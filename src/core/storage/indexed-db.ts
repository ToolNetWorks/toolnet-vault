import type {
  VaultEnvelope,
} from "../crypto/types";

import {
  validateEnvelope,
} from "../crypto/encryption";

const DB_NAME = "toolnet-vault";
const DB_VERSION = 1;
const STORE_NAME = "encrypted-vault";
const VAULT_ID = "primary";

export interface StoredVault {
  id: string;
  revision: number;
  updatedAt: number;
  envelope: VaultEnvelope;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(
        new Error("IndexedDB unavailable"),
      );
      return;
    }

    const request = indexedDB.open(
      DB_NAME,
      DB_VERSION,
    );

    request.onupgradeneeded = () => {
      const db = request.result;

      if (
        !db.objectStoreNames.contains(
          STORE_NAME,
        )
      ) {
        db.createObjectStore(
          STORE_NAME,
          { keyPath: "id" },
        );
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      db.onversionchange = () => {
        db.close();
      };

      resolve(db);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

export async function readLocalVault():
  Promise<StoredVault | null> {
  const db = await openDatabase();

  try {
    return await new Promise(
      (resolve, reject) => {
        const transaction = db.transaction(
          STORE_NAME,
          "readonly",
        );

        const request = transaction
          .objectStore(STORE_NAME)
          .get(VAULT_ID);

        request.onsuccess = () => {
          if (!request.result) {
            resolve(null);
            return;
          }

          try {
            const record =
              request.result as StoredVault;

            validateEnvelope(
              record.envelope,
            );

            if (
              !Number.isSafeInteger(
                record.revision,
              ) ||
              record.revision < 1
            ) {
              throw new Error(
                "Invalid vault revision",
              );
            }

            resolve(record);
          } catch (error) {
            reject(error);
          }
        };

        request.onerror = () => {
          reject(request.error);
        };

        transaction.onabort = () => {
          reject(transaction.error);
        };
      },
    );
  } finally {
    db.close();
  }
}

export async function saveLocalVault(
  envelope: VaultEnvelope,
  expectedRevision: number,
  _schemaVersion?: number,
): Promise<number> {
  void _schemaVersion;
  validateEnvelope(envelope);

  if (
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 0
  ) {
    throw new Error("Invalid revision");
  }

  const db = await openDatabase();

  try {
    return await new Promise(
      (resolve, reject) => {
        const transaction = db.transaction(
          STORE_NAME,
          "readwrite",
        );

        const store = transaction.objectStore(
          STORE_NAME,
        );

        const request = store.get(VAULT_ID);

        const nextRevision =
          expectedRevision + 1;

        let failure: Error | undefined;

        request.onsuccess = () => {
          const currentRevision =
            request.result?.revision ?? 0;

          if (
            currentRevision !== expectedRevision
          ) {
            failure = new Error(
              "Dữ liệu đã thay đổi. Vui lòng tải lại Vault.",
            );

            transaction.abort();
            return;
          }

          const record: StoredVault = {
            id: VAULT_ID,
            revision: nextRevision,
            updatedAt: Date.now(),
            envelope,
          };

          store.put(record);
        };

        transaction.oncomplete = () => {
          resolve(nextRevision);
        };

        transaction.onabort = () => {
          reject(
            failure ??
              transaction.error ??
              new Error("Storage aborted"),
          );
        };

        transaction.onerror = () => {
          reject(transaction.error);
        };
      },
    );
  } finally {
    db.close();
  }
}
