import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

import { validateSnapshot } from "../src/core/storage/offline-snapshot";

const origin = "https://vault.toolnet.tech";
const worker = readFileSync("src/pwa/service-worker.txt", "utf8");

type FetchRequest = {
  method: string;
  url: string;
  mode: string;
};
type WorkerEvent = {
  request: FetchRequest;
  respondWith: (response: Promise<Response>) => void;
  waitUntil: (task: Promise<void>) => void;
};

function simulateWorker(network: (request: unknown) => Promise<Response>) {
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const cached = new Map<string, Response>([
    ["/vault-offline.html", new Response("OFFLINE_VAULT")],
  ]);
  const written: string[] = [];
  const deleted: string[] = [];
  const opened: string[] = [];
  let claimed = false;
  vm.runInNewContext(worker, {
    URL,
    Response,
    self: {
      location: { origin },
      clients: { async claim() { claimed = true; } },
      addEventListener(name: string, callback: (event: WorkerEvent) => void) {
        handlers.set(name, callback);
      },
    },
    caches: {
      async keys() {
        return ["toolnet-vault-shell-old", "toolnet-vault-shell-__BUILD_VERSION__", "other-app"];
      },
      async delete(key: string) { deleted.push(key); },
      async open(key: string) {
        opened.push(key);
        return {
          async match(path: string) { return cached.get(path)?.clone(); },
          async put(path: string, response: Response) {
            written.push(path);
            cached.set(path, response);
          },
        };
      },
    },
    fetch: network,
  });

  return {
    cached, written, deleted, opened,
    get claimed() { return claimed; },
    request(path: string, options: Partial<FetchRequest> = {}) {
      let response: Promise<Response> | undefined;
      handlers.get("fetch")?.({
        request: { method: "GET", url: origin + path, mode: "navigate", ...options },
        respondWith(value) { response = value; },
        waitUntil() {},
      });
      return response;
    },
    lifecycle(name: string) {
      let pending: Promise<void> | undefined;
      handlers.get(name)?.({
        request: { method: "GET", url: origin, mode: "navigate" },
        respondWith() {},
        waitUntil(value) { pending = value; },
      });
      return pending;
    },
  };
}

test("Worker does not intercept Vault API or login pages", () => {
  const simulation = simulateWorker(async () => { throw new Error("Unexpected fetch"); });
  for (const path of ["/api", "/api/vault", "/api/vault?revision=1", "/login", "/cdn-cgi/access/login", "/preview"]) {
    assert.equal(simulation.request(path), undefined);
  }
  assert.deepEqual(simulation.opened, []);
});

for (const status of [200, 401, 403, 500, 503]) {
  test(`Worker preserves HTTP ${status} without caching the response`, async () => {
    const simulation = simulateWorker(async () => new Response("SERVER", { status }));
    const response = await simulation.request("/");
    assert.equal(response?.status, status);
    assert.equal(await response?.text(), "SERVER");
    assert.deepEqual(simulation.opened, []);
    assert.deepEqual(simulation.written, []);
  });
}

test("Worker preserves authentication redirects without caching login HTML", async () => {
  const simulation = simulateWorker(async () => Response.redirect(origin + "/login"));
  const response = await simulation.request("/");
  assert.equal(response?.status, 302);
  assert.equal(response?.headers.get("location"), origin + "/login");
  assert.deepEqual(simulation.written, []);
});

test("Worker opens offline shell only on network failure", async () => {
  const simulation = simulateWorker(async () => { throw new Error("Network unavailable"); });
  const response = await simulation.request("/");
  assert.equal(await response?.text(), "OFFLINE_VAULT");
  assert.deepEqual(simulation.written, []);
});

test("Worker returns a network error when offline shell is missing", async () => {
  const simulation = simulateWorker(async () => { throw new Error("Offline"); });
  simulation.cached.clear();
  assert.equal((await simulation.request("/"))?.type, "error");
});

test("Worker excludes writes, external origins, and Next.js data requests", () => {
  const simulation = simulateWorker(async () => { throw new Error("Unexpected fetch"); });
  assert.equal(simulation.request("/", { method: "POST" }), undefined);
  assert.equal(simulation.request("/", { url: "https://example.com/" }), undefined);
  assert.equal(simulation.request("/?_rsc=123", { mode: "cors" }), undefined);
  assert.equal(simulation.request("/vault-offline.js?other=1", { mode: "cors" }), undefined);
  assert.equal(simulation.request("/vault-offline.html", { mode: "cors" }), undefined);
  assert.deepEqual(simulation.opened, []);
});

test("Worker serves only allowlisted static assets from cache", async () => {
  const simulation = simulateWorker(async () => { throw new Error("Unexpected fetch"); });
  simulation.cached.set("/vault-offline.js", new Response("OFFLINE_ENGINE"));
  const response = await simulation.request("/vault-offline.js", { mode: "no-cors" });
  assert.equal(await response?.text(), "OFFLINE_ENGINE");
  assert.equal(simulation.request("/_next/static/app.js", { mode: "cors" }), undefined);
});

test("Worker installation caches exactly the offline shell assets", async () => {
  const types: Record<string, string> = {
    "/vault-offline.html": "text/html",
    "/vault-offline.css": "text/css",
    "/vault-offline.js": "application/javascript",
    "/vault-icon-192.png": "image/png",
  };
  const simulation = simulateWorker(async (path) => {
    assert.ok(Object.hasOwn(types, String(path)));
    return new Response("STATIC", { headers: { "content-type": types[String(path)] } });
  });
  await simulation.lifecycle("install");
  assert.deepEqual(simulation.written, Object.keys(types));
  assert.deepEqual(simulation.deleted, []);
});

for (const invalid of [
  { status: 403, type: "text/html", redirected: false },
  { status: 200, type: "text/html", redirected: false },
  { status: 200, type: "text/html", redirected: true },
]) {
  test(`Worker rejects invalid offline assets: ${JSON.stringify(invalid)}`, async () => {
    const simulation = simulateWorker(async () => {
      const response = new Response("LOGIN", {
        status: invalid.status,
        headers: { "content-type": invalid.type },
      });
      Object.defineProperty(response, "redirected", { value: invalid.redirected });
      return response;
    });
    await assert.rejects(simulation.lifecycle("install")!, /Invalid offline asset/);
    assert.deepEqual(simulation.deleted, ["toolnet-vault-shell-__BUILD_VERSION__"]);
  });
}

test("Worker activation removes only its own obsolete caches", async () => {
  const simulation = simulateWorker(async () => new Response("UNUSED"));
  await simulation.lifecycle("activate");
  assert.deepEqual(simulation.deleted, ["toolnet-vault-shell-old"]);
  assert.equal(simulation.claimed, true);
});

const validSnapshot = {
  version: 1,
  savedAt: 123,
  vault: {
    id: "primary",
    revision: 1,
    updatedAt: 100,
    envelope: {
      version: 1,
      algorithm: "AES-256-GCM",
      kdf: {
        algorithm: "argon2id",
        salt: "AAAAAAAAAAAAAAAAAAAAAA==",
        memory: 65536,
        iterations: 3,
        parallelism: 1,
      },
      iv: "AAAAAAAAAAAAAAAA",
      ciphertext: "AAAAAAAAAAAAAAAAAAAAAAAA",
    },
  },
};

test("Accepts valid encrypted offline snapshots without accessing IndexedDB", () => {
  validateSnapshot(validSnapshot);
});

test("Rejects invalid offline snapshots", () => {
  for (const invalid of [
    null, [], {}, { version: 2, savedAt: 1 },
    { ...validSnapshot, version: 2 },
    ...[-1, 1.5, NaN, Infinity, "123"].map((savedAt) => ({ ...validSnapshot, savedAt })),
    { ...validSnapshot, vault: null },
    ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1].map((revision) => ({
      ...validSnapshot, vault: { ...validSnapshot.vault, revision },
    })),
    { ...validSnapshot, vault: { ...validSnapshot.vault, id: "other" } },
    { ...validSnapshot, vault: { ...validSnapshot.vault, updatedAt: -1 } },
    { ...validSnapshot, vault: { ...validSnapshot.vault, envelope: {} } },
  ]) {
    assert.throws(() => validateSnapshot(invalid));
  }
});

test("Rejects plaintext fields anywhere in a snapshot", () => {
  assert.throws(() => validateSnapshot({ ...validSnapshot, password: "secret" }));
  assert.throws(() => validateSnapshot({
    ...validSnapshot,
    vault: { ...validSnapshot.vault, items: [{ secret: "OTP_SECRET" }] },
  }));
  assert.throws(() => validateSnapshot({
    ...validSnapshot,
    vault: {
      ...validSnapshot.vault,
      envelope: { ...validSnapshot.vault.envelope, password: "secret" },
    },
  }));
});
