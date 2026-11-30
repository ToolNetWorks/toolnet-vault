import type {
  VaultEnvelope,
} from "../crypto/types";

import {
  readLocalVault,
  saveLocalVault,
  type StoredVault,
} from "./indexed-db";

import {
  readRemoteVault,
  saveRemoteVault,
} from "../sync/remote-storage";

export interface VaultStorage {
  read: () => Promise<StoredVault | null>;

  save: (
    envelope: VaultEnvelope,
    expectedRevision: number,
    schemaVersion?: number,
  ) => Promise<number>;
}

const localStorage: VaultStorage = {
  read: readLocalVault,
  save: saveLocalVault,
};

const remoteStorage: VaultStorage = {
  read: readRemoteVault,
  save: saveRemoteVault,
};

export function getVaultStorage(
  preview: boolean,
): VaultStorage {
  return preview
    ? localStorage
    : remoteStorage;
}
