import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { BroadcastChannel } from "node:worker_threads";
import { transformSync } from "esbuild";

// Evaluate separate module instances to represent isolated tab runtimes.
const source = transformSync(readFileSync("src/core/security/vault-lock-bus.ts", "utf8"), { loader: "ts", format: "cjs" }).code;
interface LockBus {
  subscribeVaultLock(listener: () => void): () => void;
  broadcastVaultLock(): void;
}
function loadBus(window: object, channel: unknown): LockBus {
  const sandboxModule = { exports: {} };
  runInNewContext(source, { module: sandboxModule, window, BroadcastChannel: channel });
  return sandboxModule.exports as LockBus;
}

test("cross-tab channel locks every peer, carries only a lock signal and suppresses echoes", { timeout: 10000 }, async (t) => {
  const channels: BroadcastChannel[] = [];
  const messages: unknown[] = [];
  class ObservedChannel extends BroadcastChannel {
    constructor(name: string) { super(name); channels.push(this); }
    postMessage(value: unknown) { messages.push(value); super.postMessage(value); }
  }
  t.after(() => channels.forEach((channel) => channel.close()));
  const window = { addEventListener() {}, localStorage: { setItem() { throw new Error("Storage disabled"); } } };
  const [sender, peer, otherPeer] = Array.from({ length: 3 }, () => loadBus(window, ObservedChannel));
  let selfLocks = 0;
  sender.subscribeVaultLock(() => { selfLocks++; });
  const received = [peer, otherPeer].map((bus) => new Promise<void>((resolve) => {
    bus.subscribeVaultLock(() => { bus.broadcastVaultLock(); resolve(); });
  }));
  sender.broadcastVaultLock();
  await Promise.all(received);
  assert.equal(selfLocks, 0);
  assert.deepEqual(messages, ["lock"]);
});

test("cross-tab storage fallback locks peers without echo or data and honors unsubscribe", () => {
  type StorageSignal = { key: string; newValue: string | null };
  const listeners: ((event: StorageSignal) => void)[][] = [[], []];
  const writes: StorageSignal[] = [];
  const buses = listeners.map((handlers, tab) => loadBus({
    addEventListener(name: string, listener: (event: StorageSignal) => void) {
      assert.equal(name, "storage"); handlers.push(listener);
    },
    localStorage: {
      setItem(key: string, newValue: string) {
        writes.push({ key, newValue });
        listeners[1 - tab].forEach((listener) => listener({ key, newValue }));
      },
      removeItem(key: string) { listeners[1 - tab].forEach((listener) => listener({ key, newValue: null })); },
    },
  }, class { constructor() { throw new Error("BroadcastChannel unavailable"); } }));
  let locked = 0;
  const unsubscribe = buses[1].subscribeVaultLock(() => { locked++; buses[1].broadcastVaultLock(); });
  buses[0].broadcastVaultLock();
  assert.equal(locked, 1);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].key, "toolnet-vault-lock-signal");
  assert.match(writes[0].newValue!, /^\d+-[a-z0-9]*$/);
  listeners[1].forEach((listener) => listener({ key: "unrelated-preference", newValue: "value" }));
  assert.equal(locked, 1);
  unsubscribe();
  buses[0].broadcastVaultLock();
  assert.equal(locked, 1);
});
