/**
 * The five canonical Patient Metadata keys transferred to the Target Page.
 * Mirrors PatientMetadata in app/src/types/metadata.ts.
 */
export type MetadataKey = "organ" | "name" | "age" | "pesel" | "description";

export const METADATA_KEYS: readonly MetadataKey[] = [
  "organ",
  "name",
  "age",
  "pesel",
  "description",
];

export function isMetadataKey(value: unknown): value is MetadataKey {
  return typeof value === "string" && (METADATA_KEYS as readonly string[]).includes(value);
}

/** Keeps only known fields, in request order and without duplicates. */
export function requestedMetadataKeys(fields: unknown): MetadataKey[] {
  if (!Array.isArray(fields)) return [];
  const requested: MetadataKey[] = [];
  for (const field of fields) {
    if (isMetadataKey(field) && !requested.includes(field)) {
      requested.push(field);
    }
  }
  return requested;
}

export type PatientMetadata = Partial<Record<MetadataKey, string>>;
