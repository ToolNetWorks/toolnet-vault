import { validateVaultData } from "@/core/vault/validation/validate";
import type { VaultItem } from "@/core/vault/schema/types";

export const TOOLNET_EXPORT_FORMAT = "toolnet-vault-export";
export const TOOLNET_EXPORT_VERSION = 1;

export interface ToolNetExportDocument {
  format: typeof TOOLNET_EXPORT_FORMAT;
  version: typeof TOOLNET_EXPORT_VERSION;
  exportedAt: number;
  items: VaultItem[];
}

export function buildToolNetExport(
  items: readonly VaultItem[],
  now = Date.now(),
): ToolNetExportDocument {
  const document: ToolNetExportDocument = {
    format: TOOLNET_EXPORT_FORMAT,
    version: TOOLNET_EXPORT_VERSION,
    exportedAt: now,
    items: [...items],
  };
  validateVaultData({ version: 2, items: document.items });
  return document;
}

export function serializeToolNetExport(document: ToolNetExportDocument): string {
  return JSON.stringify(document, null, 2);
}
