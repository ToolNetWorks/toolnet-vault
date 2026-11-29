import { vaultItemIdentity } from "@/core/backup/merge";
import type { VaultItem } from "@/core/vault/schema/types";

import type { NormalizedBatch } from "./import-normalization";

export type ConflictDecision = "skip" | "keep-both" | "replace";

export interface ConflictOutcome {
  items: VaultItem[];
  replacedIds: string[];
  skipped: number;
  keptBoth: number;
  replaced: number;
}

/**
 * Builds the selected portion of the candidate Vault. Conflicting rows skip by
 * default; replacement requires an explicit per-row decision from the user.
 */
export function applyConflictDecisions(
  batch: NormalizedBatch,
  decisions: Readonly<Record<string, ConflictDecision>>,
  existing: readonly VaultItem[],
): ConflictOutcome {
  const outcome: ConflictOutcome = {
    items: [],
    replacedIds: [],
    skipped: 0,
    keptBoth: 0,
    replaced: 0,
  };

  for (const entry of batch.items) {
    if (!entry.selected) continue;
    if (entry.validationErrors.length > 0 || !entry.item) {
      outcome.skipped += 1;
      continue;
    }

    if (entry.duplicateStatus === "duplicate") {
      outcome.skipped += 1;
      continue;
    }

    if (entry.duplicateStatus === "conflict") {
      const decision = decisions[entry.key] ?? "skip";
      if (decision === "skip") {
        outcome.skipped += 1;
        continue;
      }
      if (decision === "replace") {
        for (const current of existing) {
          if (
            current.id === entry.item.id ||
            vaultItemIdentity(current) === vaultItemIdentity(entry.item)
          ) {
            if (!outcome.replacedIds.includes(current.id)) {
              outcome.replacedIds.push(current.id);
            }
          }
        }
        outcome.replaced += 1;
      } else {
        outcome.keptBoth += 1;
      }
    }

    outcome.items.push(entry.item);
  }

  return outcome;
}
