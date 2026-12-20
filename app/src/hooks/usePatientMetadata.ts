import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WebSocketOutgoingMessage } from "../types/websocket";
import { METADATA_KEYS, MetadataKey, PatientMetadata } from "../types/metadata";
import { createMetadataMessage, createMetadataUpdateMessage } from "../utils/messages";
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

const PATIENT_METADATA_STORAGE_KEY = "patientMetadata";
const LEGACY_PATIENT_META_KEY = "selectedPatient";

export const removeLegacyPatientMetadata = () => {
  try {
    globalThis.localStorage?.removeItem(LEGACY_PATIENT_META_KEY);
  } catch {
    // Storage access may be blocked; legacy cleanup is best-effort.
  }
};

const readStoredPatientMetadata = (): Partial<PatientMetadata> => {
  try {
    const raw = globalThis.sessionStorage?.getItem(PATIENT_METADATA_STORAGE_KEY);
    if (!raw) {
      return {};
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const stored: Partial<PatientMetadata> = {};
    for (const field of METADATA_KEYS) {
      const value = (parsed as Record<string, unknown>)[field];
      if (typeof value === "string") {
        stored[field] = value;
      }
    }
    return stored;
  } catch {
    return {};
  }
};

const persistPatientMetadata = (metadata: Partial<PatientMetadata>) => {
  try {
    const stored = readStoredPatientMetadata();
    const merged = createEmptyMetadata();
    for (const field of METADATA_KEYS) {
      const value = metadata[field] ?? stored[field];
      merged[field] = value ?? "";
    }
    globalThis.sessionStorage?.setItem(PATIENT_METADATA_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Persistence is best-effort; the form must keep working without storage.
  }
};

const loadPatientMetadata = <K extends MetadataKey>(
  fields: readonly K[]
): Record<K, string> => {
  removeLegacyPatientMetadata();
  const stored = readStoredPatientMetadata();
  const initialMetadata = createEmptyMetadata(fields);
  for (const field of fields) {
    initialMetadata[field] = (stored[field] ?? "") as Record<K, string>[K];
  }
  return initialMetadata;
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

  const metadataRef = useRef(metadata);
  metadataRef.current = metadata;

  useEffect(() => {
    const syncMetadata = async () => {
      sendMessage(createMetadataMessage(metadataRef.current));
    };

    wsManager.subscribeToClass("open", syncMetadata);
    if (wsManager.getSnapshot().isConnected) {
      sendMessage(createMetadataMessage(metadataRef.current));
    }
    return () => wsManager.deleteSubscriptionToClass("open", syncMetadata);
  }, [sendMessage]);

  const updateField = useCallback(
    (field: MetadataKey, value: string) => {
      if (!scope.includes(field as K)) return;

      setMetadata((prevMetadata) => {
        const newMetadata = updateMetadataField(
          prevMetadata,
          field as keyof Record<K, string> & MetadataKey,
          value
        ) as Record<K, string>;
        persistPatientMetadata(newMetadata);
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
