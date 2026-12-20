import { useCallback, useMemo, useState } from "react";
import { WebSocketOutgoingMessage } from "../types/websocket";
import { METADATA_KEYS, MetadataKey, PatientMetadata } from "../types/metadata";
import { createMetadataUpdateMessage } from "../utils/messages";
import { wsManager } from "@/lib/managers/WebSocketConnectionManager";

export const normalizeMetadataScope = <K extends MetadataKey>(
  fields?: readonly K[]
): readonly K[] => fields ?? (METADATA_KEYS as unknown as readonly K[]);

export const createEmptyMetadata = <K extends MetadataKey = MetadataKey>(
  fields: readonly K[] = METADATA_KEYS as unknown as readonly K[]
): Record<K, string> => {
  const entries = fields.map((field) => [field, ""]);
  return Object.fromEntries(entries) as Record<K, string>;
};

export const updateMetadataField = <T extends Partial<PatientMetadata>>(
  metadata: T,
  field: keyof T & MetadataKey,
  value: string
): T => ({
  ...metadata,
  [field]: value,
});

export const clearDescription = (metadata: Partial<PatientMetadata>): Partial<PatientMetadata> =>
  updateMetadataField(metadata, "description", "");

const PATIENT_META_KEY = 'selectedPatient';

const loadPatientMetadata = <K extends MetadataKey>(
  fields: readonly K[]
): Record<K, string> => {
  const savedPatient = localStorage.getItem(PATIENT_META_KEY);
  if (!savedPatient) {
    console.log('No patient data found in localStorage, using empty metadata');
    return createEmptyMetadata(fields);
  }

  try {
    const patient = JSON.parse(savedPatient) as Partial<PatientMetadata>;
    const initialMetadata = createEmptyMetadata(fields);
    for (const field of fields) {
      const value = patient[field];
      if (value !== undefined && value !== null) {
        initialMetadata[field] = String(value) as Record<K, string>[K];
      }
    }
    return initialMetadata;
  } catch (error) {
    console.error('Error parsing patient data:', error);
    return createEmptyMetadata(fields);
  }
};

export default function usePatientMetadata<K extends MetadataKey = MetadataKey>(
  fields?: readonly K[]
) {
  const scope = useMemo(
    () => Array.from(new Set(normalizeMetadataScope(fields))),
    [fields]
  );

  const [metadata, setMetadata] = useState<Record<K, string>>(() =>
    loadPatientMetadata(scope)
  );

  const sendMessage = useCallback((message: WebSocketOutgoingMessage) => {
    try {
      wsManager.sendMessage(message);
    } catch (e) {
      // intentionally pass through to ignore connection errors
    }
  }, []);

  const updateField = useCallback(
    (field: MetadataKey, value: string) => {
      if (!scope.includes(field as K)) return;

      setMetadata((prevMetadata) => {
        const newMetadata = updateMetadataField(
          prevMetadata,
          field as keyof Record<K, string> & MetadataKey,
          value
        ) as Record<K, string>;
        sendMessage(createMetadataUpdateMessage(newMetadata));
        return newMetadata;
      });
    },
    [scope, sendMessage]
  );

  const clearDescriptionField = useCallback(() => {
    updateField("description", "");
  }, [updateField]);

  return {
    metadata,
    fields: scope,
    updateField,
    clearDescriptionField,
    setDescription: (description: string) => updateField("description", description),
  };
};
