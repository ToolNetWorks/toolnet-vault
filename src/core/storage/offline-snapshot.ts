import { createStore, get, set, del } from "idb-keyval";

import type { StoredVault } from "./indexed-db";
import { validateSyncEnvelope } from "../sync/protocol";

// Creating the store lazily keeps this module safe to import during SSR.
let store: ReturnType<typeof createStore> | undefined;

function getStore() {
  if (!store) {
    store = createStore("toolnet-vault-offline", "snapshots");
  }
  return store;
}

const SNAPSHOT_KEY = "primary";

export interface OfflineSnapshot {
  version: 1;
  savedAt: number;
  vault: StoredVault;
}

function hasExactKeys(value: object, keys: string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

export function validateSnapshot(
  input: unknown,
): asserts input is OfflineSnapshot {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input) ||
    !hasExactKeys(input, ["version", "savedAt", "vault"])
  ) {
    throw new Error("Invalid snapshot");
  }

  const value = input as Partial<OfflineSnapshot>;
  const vault = value.vault;
  if (
    value.version !== 1 ||
    typeof value.savedAt !== "number" ||
    !Number.isSafeInteger(value.savedAt) ||
    value.savedAt < 0 ||
    typeof vault !== "object" ||
    vault === null ||
    Array.isArray(vault) ||
    !hasExactKeys(vault, ["id", "revision", "updatedAt", "envelope"]) ||
    vault.id !== "primary" ||
    !Number.isSafeInteger(vault.revision) ||
    vault.revision < 1 ||
    !Number.isSafeInteger(vault.updatedAt) ||
    vault.updatedAt < 0
  ) {
    throw new Error("Invalid snapshot metadata");
  }
  validateSyncEnvelope(vault.envelope);
}

export async function readOfflineSnapshot(): Promise<OfflineSnapshot | null> {
  const value: unknown = await get(SNAPSHOT_KEY, getStore());
  if (value === undefined) return null;
  validateSnapshot(value);
  return value;
}

export async function saveOfflineSnapshot(
  vault: StoredVault,
): Promise<OfflineSnapshot> {
  const snapshot: OfflineSnapshot = {
    version: 1,
    savedAt: Date.now(),
    vault,
  };
  validateSnapshot(snapshot);
  await set(SNAPSHOT_KEY, snapshot, getStore());
  return snapshot;
}

export async function deleteOfflineSnapshot(): Promise<void> {
  await del(SNAPSHOT_KEY, getStore());
}
