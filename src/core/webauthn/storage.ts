import {
  createStore,
  del,
  get,
  set,
} from "idb-keyval";

let store: ReturnType<typeof createStore> | undefined;

function getStore() {
  if (!store) {
    store = createStore(
      "toolnet-vault-quick-unlock",
      "credentials",
    );
  }
  return store;
}

export async function readQuickUnlockRecord(): Promise<unknown> {
  return get("primary", getStore());
}

export async function writeQuickUnlockRecord(
  record: unknown,
): Promise<void> {
  await set("primary", record, getStore());
}

export async function removeQuickUnlockRecord(): Promise<void> {
  await del("primary", getStore());
}
