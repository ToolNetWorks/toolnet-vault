import { createVault, sealVault } from "./master-key";
import {
  validateVaultData,
} from "../vault/validation/validate";
import type { StoredVaultData } from "../vault/schema/version";
import type { VaultEnvelope, UnlockedVault } from "./types";

export async function rekeyVault(
  data: StoredVaultData,
  newPassword: string,
): Promise<{ envelope: VaultEnvelope; session: UnlockedVault }> {
  validateVaultData(data);
  const created = await createVault(newPassword);
  const envelope = await sealVault(created.session, data);
  return { envelope, session: { ...created.session, data } };
}
