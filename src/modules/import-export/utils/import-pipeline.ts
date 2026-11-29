import type { VaultItem } from "@/core/vault/schema/types";

import { runAdapter } from "../adapters";
import type { RunAdapterInput } from "../adapters";
import { classifyDuplicates } from "./import-duplicates";
import { normalizeImportBatch } from "./import-normalization";
import type { NormalizedBatch } from "./import-normalization";
import { summarizeBatch } from "./import-validation";
import type { ImportSummary } from "./import-validation";

export interface ImportAnalysis {
  batch: NormalizedBatch;
  summary: ImportSummary;
  warnings: string[];
  unsupportedFields: string[];
}

/**
 * Single entry point used by the wizard: parse -> map -> normalize -> validate
 * -> classify duplicates/conflicts. Nothing is written here.
 */
export async function analyzeImport(
  input: RunAdapterInput,
  existing: readonly VaultItem[],
): Promise<ImportAnalysis> {
  const adapter = await runAdapter(input);
  const batch = normalizeImportBatch(adapter.raw, input.sourceType);
  const classified = classifyDuplicates(batch, existing);
  const warnings = [
    ...adapter.warnings,
    ...adapter.raw
      .filter((entry) => entry.warnings?.length)
      .flatMap((entry) => entry.warnings ?? []),
  ];

  return {
    batch: classified,
    summary: summarizeBatch(classified),
    warnings,
    unsupportedFields: [
      ...new Set([
        ...adapter.unsupportedFields,
        ...classified.items.flatMap((entry) => entry.unsupportedFields),
      ]),
    ],
  };
}
