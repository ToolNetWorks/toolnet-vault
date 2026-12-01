import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { webcrypto } from "node:crypto";
import { transformSync } from "esbuild";
import type { useVault } from "../src/core/vault/use-vault";

type Hook = ReturnType<typeof useVault>;
type Effect = { dependencies: unknown[]; cleanup?: () => void };

/** Executes the real hook with deterministic hook slots and mocked browser/storage IO. */
function sessionHarness() {
  const slots: unknown[] = [];
  const effects: Effect[] = [];
  let cursor = 0;
  let effectCursor = 0;
  let pendingEffects: (() => void)[] = [];
  let hidden = false;
  let failQuickUnlockRemoval = false;
  function memo(factory: () => unknown, dependencies: unknown[]) {
    const index = cursor++;
    const previous = slots[index] as { dependencies: unknown[]; value: unknown } | undefined;
    if (!previous || dependencies.some((value, i) => !Object.is(value, previous.dependencies[i]))) {
      slots[index] = { dependencies, value: factory() };
    }
    return (slots[index] as { value: unknown }).value;
  }
  const react = {
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (next: unknown) => { slots[index] = typeof next === "function" ? next(slots[index]) : next; }];
    },
    useRef(initial: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useMemo: memo,
    useCallback: (callback: unknown, dependencies: unknown[]) => memo(() => callback, dependencies),
    useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
    useEffect(action: () => (() => void) | void, dependencies: unknown[]) {
      const index = effectCursor++;
      const previous = effects[index];
      if (!previous || dependencies.some((value, i) => !Object.is(value, previous.dependencies[i]))) {
        pendingEffects.push(() => {
          previous?.cleanup?.();
          effects[index] = { dependencies, cleanup: action() || undefined };
        });
      }
    },
  };
  const data = { version: 2, items: [] };
  const session = { data };
  const envelope = { synthetic: true };
  let stored: { envelope: object; revision: number } | null = null;
  const storage = {
    read: async () => stored,
    save: async (next: object, revision: number) => {
      assert.equal(revision, stored?.revision ?? 0, "storage retains the CAS revision");
      stored = { envelope: next, revision: revision + 1 };
      return stored.revision;
    },
  };
  const require = createRequire(resolve("src/core/vault/use-vault.ts"));
  const mocks: Record<string, unknown> = {
    react,
    "@/core/crypto/master-key": {
      createVault: async () => ({ session, envelope }),
      unlockVault: async () => session,
      sealVault: async () => envelope,
    },
    "@/core/storage/vault-storage": { getVaultStorage: () => storage },
    "@/core/security/vault-lock-bus": { broadcastVaultLock() {}, subscribeVaultLock: () => () => {} },
    "@/core/webauthn/quick-unlock": {
      readQuickUnlock: async () => null,
      deleteQuickUnlock: async () => {
        if (failQuickUnlockRemoval) throw new Error("Synthetic local removal failure");
      },
    },
  };
  const compiled = transformSync(readFileSync("src/core/vault/use-vault.ts", "utf8"), { loader: "ts", format: "cjs" }).code;
  const loadedHook = { exports: {} as { useVault: (preview: boolean) => Hook } };
  const listener = () => {};
  runInNewContext(compiled, {
    module: loadedHook, exports: loadedHook.exports,
    require: (name: string) => mocks[name] ?? require(name.startsWith("@/") ? resolve("src", name.slice(2)) : name),
    window: { isSecureContext: true, location: { hostname: "localhost" }, addEventListener: listener, removeEventListener: listener, setInterval: () => 1, clearInterval: listener },
    document: { get hidden() { return hidden; }, addEventListener: listener, removeEventListener: listener },
    navigator: { onLine: true }, crypto: webcrypto,
  });
  return {
    render() {
      cursor = 0;
      effectCursor = 0;
      const hook = loadedHook.exports.useVault(false);
      const queued = pendingEffects;
      pendingEffects = [];
      queued.forEach((effect) => effect());
      return hook;
    },
    unmount() { effects.forEach((effect) => effect.cleanup?.()); },
    setHidden(value: boolean) { hidden = value; },
    setQuickUnlockRemovalFailure(value: boolean) { failQuickUnlockRemoval = value; },
  };
}

test("Vault session identity survives commits and changes on lock, reactivation and teardown", async () => {
  const harness = sessionHarness();
  harness.render();
  await new Promise<void>((done) => setImmediate(done));
  let vault = harness.render();
  assert.equal(vault.mode, "setup");
  await vault.authenticate("Synthetic-session-test-only!");
  vault = harness.render();
  assert.equal(vault.mode, "open");
  const opened = vault.getSessionGeneration();
  assert.equal(await vault.commit({ version: 2, items: [] }), true);
  assert.equal(vault.getSessionGeneration(), opened, "an encrypted write is not a new session");
  assert.equal(await vault.commit({ version: 2, items: [] }), true);
  assert.equal(vault.getSessionGeneration(), opened, "repeated writes retain session identity");
  vault.lock();
  const locked = vault.getSessionGeneration();
  assert.notEqual(locked, opened);
  assert.equal(vault.canUse(), false);
  vault = harness.render();
  await vault.authenticate("Synthetic-session-test-only!");
  vault = harness.render();
  assert.equal(vault.mode, "open");
  assert.notEqual(vault.getSessionGeneration(), locked);
  const reopened = vault.getSessionGeneration();
  harness.unmount();
  assert.notEqual(vault.getSessionGeneration(), reopened, "teardown invalidates pending UI work");
  assert.equal(vault.canUse(), false);
});

test("background lock follows the app-switch preference without extending auto-lock", async () => {
  const harness = sessionHarness();
  harness.render();
  await new Promise<void>((done) => setImmediate(done));
  let vault = harness.render();
  await vault.authenticate("Synthetic-session-test-only!");
  vault = harness.render();

  vault.updateAutoLockSeconds(300);
  vault.updateLockOnAppSwitch(false);
  vault = harness.render();
  harness.setHidden(true);
  assert.equal(vault.canUse(), true, "a short background transition does not lock when the toggle is off");
  assert.equal(vault.mode, "open");

  vault.updateLockOnAppSwitch(true);
  vault = harness.render();
  assert.equal(vault.canUse(), false, "the enabled toggle locks on a hidden document");
  assert.equal(harness.render().mode, "locked");
  harness.setHidden(false);
  vault.updateLockOnAppSwitch(true);
  vault.updateAutoLockSeconds(300);
  harness.unmount();
});

test("disabling Quick Unlock reports local storage removal failures", async () => {
  const harness = sessionHarness();
  harness.render();
  await new Promise<void>((done) => setImmediate(done));
  const vault = harness.render();
  harness.setQuickUnlockRemovalFailure(true);
  await assert.rejects(vault.revokeQuickUnlock(), /Synthetic local removal failure/);
  harness.unmount();
});
