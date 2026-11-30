import { validateVaultData } from "@/core/vault/validation/validate";
import type {
  VaultData,
  VaultDataV2,
  VaultDataWithItems,
  VaultItem,
} from "@/core/vault/schema/types";

import { checkImportCapacity } from "./import-limits";
import { assertV2Writable } from "./import-validation";

export interface ImportCommitOptions {
  current: VaultDataWithItems;
  items: readonly VaultItem[];
  replacedIds?: readonly string[];
  schemaVersion: number;
  v2WriteEnabled: boolean;
  canUse: () => boolean;
  /** The existing vault controller commit — validate, seal, save, revision CAS. */
  commit: (data: VaultData) => Promise<boolean>;
}

export interface ImportCommitReport {
  ok: boolean;
  imported: number;
  replaced: number;
  failed: number;
  reason: string;
}

/**
 * One atomic commit for the entire import. No per-item writes, no partial
 * success reporting, and no retry that could create duplicates.
 */
export async function commitImportItems(
  options: ImportCommitOptions,
): Promise<ImportCommitReport> {
  const failed = (reason: string): ImportCommitReport => ({
    ok: false,
    imported: 0,
    replaced: 0,
    failed: options.items.length,
    reason,
  });

  if (!options.canUse()) {
    return failed("Vault đã khóa hoặc phiên không còn hợp lệ.");
  }
  if (options.items.length === 0) {
    return { ok: true, imported: 0, replaced: 0, failed: 0, reason: "" };
  }

  // The V2 import pipeline must not replace a V3 payload with an item-only one.
  if (options.current.version === 3) {
    return failed("Import này chưa hỗ trợ Vault có Projects. Dùng khôi phục backup mã hóa để giữ liên kết.");
  }

  try {
    assertV2Writable(options.items, options.schemaVersion, options.v2WriteEnabled);
  } catch (cause) {
    return failed(cause instanceof Error ? cause.message : "Ghi Schema V2 bị chặn.");
  }

  const replaced = new Set(options.replacedIds ?? []);
  const candidate: VaultDataV2 = {
    version: 2,
    items: [
      ...options.current.items.filter((item) => !replaced.has(item.id)),
      ...options.items,
    ],
  };

  try {
    validateVaultData(candidate);
  } catch {
    return failed("Dữ liệu sau nhập không hợp lệ; không có thay đổi nào được ghi.");
  }

  const capacity = checkImportCapacity(
    options.current.items.filter((item) => !replaced.has(item.id)),
    options.items,
  );
  if (!capacity.ok) {
    return failed(capacity.reason);
  }

  if (!options.canUse()) {
    return failed("Vault đã khóa trước khi ghi.");
  }

  let saved = false;
  try {
    saved = await options.commit(candidate);
  } catch {
    return failed("Không thể lưu dữ liệu đã mã hóa.");
  }

  // The session may have ended during the async seal/save. Never claim success
  // when the current session can no longer confirm the write.
  if (!saved || !options.canUse()) {
    return failed(
      saved
        ? "Dữ liệu có thể đã được lưu nhưng phiên kết thúc. Hãy mở khóa lại để kiểm tra."
        : "Ghi dữ liệu đã mã hóa thất bại. Vault hiện tại không thay đổi.",
    );
  }

  return {
    ok: true,
    imported: options.items.length,
    replaced: replaced.size,
    failed: 0,
    reason: "",
  };
}
