import { resolveFieldControls } from "./mapping-resolver";
import { fillControl } from "./form-filler";
import { METADATA_KEYS, type MetadataKey, type PatientMetadata } from "../shared/metadata";
import type { MappingSet } from "../shared/config";
import type { FieldResult } from "../shared/report";

/**
 * Resolves only the requested fields and fills the ones found on the page.
 * Never submits the form and never clicks anything (glossary: Transfer).
 */
export function applyTransfer(
  doc: Document,
  metadata: PatientMetadata,
  mapping: MappingSet,
  fields: readonly MetadataKey[] = METADATA_KEYS,
): FieldResult[] {
  const resolved = resolveFieldControls(doc, mapping, fields);
  const results: FieldResult[] = [];

  for (const entry of resolved) {
    if (entry.status === "not_found" || !entry.element) {
      results.push({ field: entry.field, status: "not_found" });
      continue;
    }
    try {
      fillControl(entry.element, metadata[entry.field] ?? "");
      results.push({ field: entry.field, status: "filled", strategy: entry.strategy });
    } catch (error) {
      results.push({
        field: entry.field,
        status: "failed",
        strategy: entry.strategy,
        detail: error instanceof Error ? error.message : undefined,
      });
    }
  }

  return results;
}
