import { unlockVault } from "@/core/crypto/master-key";

/**
 * Re-verifies the Master Password for plaintext export using the existing
 * encrypted envelope. It never replaces the current master password or session
 * key and produces no plaintext file.
 */
export async function verifyMasterPassword(
  exportBackup: () => Promise<unknown>,
  password: string,
  canUse: () => boolean,
): Promise<boolean> {
  if (!password || !canUse()) return false;
  if (!password || password.length > 1024) return false;

  const backup = await exportBackup();
  if (!canUse() || typeof backup !== "object" || backup === null) return false;
  const envelope = (backup as { envelope?: unknown }).envelope;
  if (!envelope) return false;

  await unlockVault(password, envelope);
  return canUse();
}
