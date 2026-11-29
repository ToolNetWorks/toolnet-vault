import { MAX_RECOVERY_CODES, MAX_RECOVERY_CODE_BYTES } from "@/core/vault/schema/limits";
import type { RecoveryCode, RecoveryCodesItem } from "@/core/vault/schema/types";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

export type IdentifiedRecoveryCode = RecoveryCode & { id: string; createdAt: number };

export function validateRecoveryCodes(codes: readonly string[]): void {
  if (!codes.length || codes.length > MAX_RECOVERY_CODES) throw new Error(`Cần từ 1 đến ${MAX_RECOVERY_CODES} mã.`);
  const seen = new Set<string>();
  for (const code of codes) {
    if (!code.trim() || /[\r\n\u0000]/.test(code) || new TextEncoder().encode(code).length > MAX_RECOVERY_CODE_BYTES) {
      throw new Error("Mỗi mã phải nằm trên một dòng, không rỗng và tối đa 512 bytes UTF-8.");
    }
    if (seen.has(code)) throw new Error("Có mã trùng lặp. Hãy kiểm tra lại lựa chọn.");
    seen.add(code);
  }
}

export function newRecoveryEntries(codes: readonly string[], now = Date.now()): IdentifiedRecoveryCode[] {
  validateRecoveryCodes(codes);
  return codes.map((code) => ({ id: crypto.randomUUID(), code, used: false, createdAt: now }));
}

// Legacy IDs are deterministic, independent of array order, then persisted by
// the next explicit edit. No mutation/migration of the stored envelope on read.
export function recoveryEntries(item: RecoveryCodesItem): IdentifiedRecoveryCode[] {
  return item.codes.map((entry) => ({
    ...entry,
    id: entry.id ?? `legacy-${bytesToHex(sha256(new TextEncoder().encode(JSON.stringify([item.id, entry.code]))))}`,
    createdAt: entry.createdAt ?? item.createdAt,
  }));
}

export function markRecoveryCode(entries: IdentifiedRecoveryCode[], id: string, used: boolean, now = Date.now()): IdentifiedRecoveryCode[] {
  return entries.map((entry) => entry.id === id ? { ...entry, used, usedAt: used ? now : undefined } : entry);
}

export const RECOVERY_PROVIDERS = ["Google", "Gmail", "GitHub", "Cloudflare", "Microsoft", "Apple", "Facebook", "Instagram", "TikTok", "Telegram", "Discord", "Vercel", "Render", "OpenAI", "GitLab", "Dropbox", "Amazon", "Custom Provider"];
