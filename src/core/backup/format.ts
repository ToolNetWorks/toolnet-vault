import type { VaultEnvelope } from "../crypto/types";
import { validateSyncEnvelope } from "../sync/protocol";

export const MAX_BACKUP_BYTES = 4 * 1024 * 1024 + 8192;

export interface VaultBackup {
  format: "toolnet-vault-backup";
  version: 1;
  exportedAt: number;
  envelope: VaultEnvelope;
}

export function validateBackup(value: unknown): asserts value is VaultBackup {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("File backup không hợp lệ.");
  }
  const keys = ["format", "version", "exportedAt", "envelope"];
  if (
    Object.keys(value).length !== keys.length ||
    !keys.every((key) => Object.hasOwn(value, key))
  ) {
    throw new Error("Cấu trúc backup không hợp lệ.");
  }
  const backup = value as Partial<VaultBackup>;
  if (
    backup.format !== "toolnet-vault-backup" ||
    backup.version !== 1 ||
    typeof backup.exportedAt !== "number" ||
    !Number.isSafeInteger(backup.exportedAt) ||
    backup.exportedAt < 0
  ) {
    throw new Error("Phiên bản backup chưa được hỗ trợ.");
  }
  validateSyncEnvelope(backup.envelope);
}

export function createBackup(envelope: VaultEnvelope): VaultBackup {
  const backup: VaultBackup = {
    format: "toolnet-vault-backup",
    version: 1,
    exportedAt: Date.now(),
    envelope,
  };
  validateBackup(backup);
  return backup;
}

export function parseBackup(text: string): VaultBackup {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    throw new Error("File backup quá lớn.");
  }
  const value: unknown = JSON.parse(text);
  validateBackup(value);
  return value;
}
