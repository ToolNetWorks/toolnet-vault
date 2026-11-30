import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

export function projectIdFromLegacyName(name: string): string {
  return `project-${bytesToHex(sha256(new TextEncoder().encode(name)))}`;
}
