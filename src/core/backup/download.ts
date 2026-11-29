import { MAX_BACKUP_BYTES, parseBackup, validateBackup, type VaultBackup } from "./format";

export async function readBackupFile(file: File): Promise<VaultBackup> {
  if (file.size < 1 || file.size > MAX_BACKUP_BYTES) {
    throw new Error("Kích thước file backup không hợp lệ.");
  }
  return parseBackup(await file.text());
}

export function downloadBackup(backup: VaultBackup): void {
  validateBackup(backup);
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/octet-stream",
  });
  const date = new Date(backup.exportedAt).toISOString().replace(/[:.]/g, "-");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `toolnet-vault-${date}.vault`;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
