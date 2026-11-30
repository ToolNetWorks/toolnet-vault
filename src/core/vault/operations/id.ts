import { randomBytes } from "@/core/crypto/random";

export function newVaultId(): string {
  return Array.from(randomBytes(16))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
