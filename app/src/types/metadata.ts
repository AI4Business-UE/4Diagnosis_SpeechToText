export type PatientMetadata = {
  organ: string;
  name: string;
  age: string;
  pesel: string;
  description: string;
};

export type MetadataKey = keyof PatientMetadata;

export const METADATA_KEYS = [
  "organ",
  "name",
  "age",
  "pesel",
  "description",
] as const satisfies readonly MetadataKey[];
