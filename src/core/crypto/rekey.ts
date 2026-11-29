import { createVault, sealVault } from "./master-key";
import { validateVaultData, type VaultData } from "../vault/data";
import type { VaultEnvelope, UnlockedVault } from "./types";

export async function rekeyVault(
  data: VaultData,
  newPassword: string,
): Promise<{ envelope: VaultEnvelope; session: UnlockedVault }> {
  validateVaultData(data);
  const created = await createVault(newPassword);
  const envelope = await sealVault(created.session, data);
  return { envelope, session: { ...created.session, data } };
}
