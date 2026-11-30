import test from "node:test";
import assert from "node:assert/strict";
import { releaseInputs, releaseLegacyData, releaseProjects } from "./fixtures/release-v1.1";
import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import { decryptVault } from "../src/core/crypto/encryption";
import { createBackup, parseBackup } from "../src/core/backup/format";
import { mergeBackupData } from "../src/core/backup/merge";
import { selectBackupProject } from "../src/core/backup/select";
import { createVaultController } from "../src/core/vault/controller";
import { migrateVaultDataToV3 } from "../src/core/vault/migrations/projects";
import { resolveStoredData } from "../src/core/vault/migrations/migrate";
import { validateVaultData, validateV3Data } from "../src/core/vault/validation/validate";
import { getProjectItems } from "../src/core/vault/projects/selectors";
import { buildSearchIndex, searchIndex } from "../src/modules/global-search/utils/search-engine";
import { getVaultStatistics } from "../src/modules/dashboard/utils/vault-statistics";
import { saveRemoteVault } from "../src/core/sync/remote-storage";
import { parseWriteRequest } from "../src/core/sync/protocol";
import { validateSnapshot } from "../src/core/storage/offline-snapshot";
import { generateTotp } from "../src/modules/authenticator/totp";
import { deriveVaultKeyMaterial } from "../src/core/crypto/key-derivation";
import { fromBase64 } from "../src/core/crypto/encoding";
import { randomBytes } from "../src/core/crypto/random";
import { matchesVaultSalt, toBase64Url, unwrapVaultKey, wrapVaultKey, type QuickUnlockRecord } from "../src/core/webauthn/prf-crypto";
import type { VaultDataV3 } from "../src/core/vault/schema/types";

const empty = (): VaultDataV3 => ({ version: 3, items: [], projects: [], memberships: [], relationships: [] });
const masterPassword = "Synthetic-release-master-password-2026!";

test("release scenario: ToolNet projects share originals, preserve graphs and restore encrypted backups", async (t) => {
  const { session, envelope: initialEnvelope } = await createVault(masterPassword);
  let data = empty();
  let stored = initialEnvelope;
  let revision = 0;
  let unlocked = true;
  const requests: string[] = [];
  const nativeFetch = globalThis.fetch;
  // Exercise the actual sync serializer against a memory-only CAS endpoint.
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/vault");
    assert.equal(options?.method, "PUT");
    assert.equal(options?.credentials, "same-origin");
    assert.equal(options?.cache, "no-store");
    assert.equal(options?.redirect, "error");
    assert.equal(new Headers(options.headers).get("x-toolnet-vault-write-protocol"), "4");
    const body = String(options.body);
    requests.push(body);
    const request = parseWriteRequest(JSON.parse(body));
    if (request.expectedRevision !== revision) return new Response(null, { status: 409 });
    stored = request.envelope;
    return Response.json({ success: true, revision: ++revision });
  };
  t.after(() => { globalThis.fetch = nativeFetch; });
  const controller = createVaultController({
    read: () => data, canUse: () => unlocked, isBusy: () => false, migrateToV2: async () => false,
    write: async (candidate) => {
      validateV3Data(candidate);
      revision = await saveRemoteVault(await sealVault(session, candidate), revision, 3);
      data = candidate;
      return true;
    },
  });
  for (const name of releaseProjects) assert.ok(await controller.createProject({ name, icon: "folder", favorite: false, pinned: false, archived: false }));
  const [bot, api, a, b] = data.projects;
  const ids = new Map<string, string>();
  for (const input of releaseInputs) {
    const item = await controller.createItem(input, bot.id);
    assert.ok(item);
    ids.set(item.type === "totp" ? "Cloudflare 2FA" : item.title, item.id);
  }
  const id = (title: string) => { const result = ids.get(title); assert.ok(result); return result; };
  const github = id("GitHub Account");
  for (const project of [api, a]) assert.equal(await controller.addItemToProject(project.id, github), true);
  assert.equal(controller.getItemProjects(github).length, 3);
  assert.equal(data.items.filter((item) => item.id === github).length, 1);

  for (const title of ["Neon Production DB", "Neon Staging DB"]) assert.ok(await controller.createItemRelationship(id(title), id("Neon Account"), "credential_for"));
  assert.equal(controller.getRelatedItems(id("Neon Account")).length, 2);
  assert.ok(await controller.createItemRelationship(id("Cloudflare API Token"), id("Cloudflare Account"), "token_for"));
  assert.ok(await controller.createItemRelationship(id("Cloudflare 2FA"), id("Cloudflare Account"), "authenticates"));
  assert.ok(await controller.createItemRelationship(id("Cloudflare Recovery"), id("Cloudflare Account"), "recovery_for"));
  assert.equal(await controller.saveServiceGroup({ name: "Cloudflare deployment", provider: "Cloudflare", projectIds: [bot.id, api.id] }), true);
  assert.equal(await controller.changeServiceItems(data.serviceGroups![0].id, [id("Cloudflare Account"), id("Cloudflare API Token"), id("Cloudflare 2FA")]), true);

  const changedPassword = "  SYNTHETIC-updated-original!\n$'\\\"  ";
  const beforeEdit = revision;
  assert.equal(await controller.updateItem(github, { password: changedPassword }), true);
  assert.equal(revision, beforeEdit + 1);
  for (const project of [bot, api, a]) {
    const item = getProjectItems(data, project.id).find((item) => item.id === github);
    assert.equal(item?.type === "password" && item.password, changedPassword);
  }
  assert.equal(await controller.removeItemFromProject(a.id, github), true);
  assert.deepEqual(controller.getItemProjects(github).map((project) => project.id), [bot.id, api.id]);
  const originals = structuredClone(data.items);
  assert.equal(await controller.transferProjectItem(id("ToolNet VPS"), b.id, bot.id), true);
  assert.deepEqual(controller.getItemProjects(id("ToolNet VPS")).map((project) => project.id), [b.id]);
  assert.deepEqual(data.items, originals);
  assert.equal(await controller.deleteProject(b.id), true);
  assert.deepEqual(data.items, originals);

  const index = buildSearchIndex(data);
  for (const [title, itemId] of ids) {
    const query = title === "Cloudflare 2FA" ? "Cloudflare synthetic@example.test" : title;
    assert.ok(searchIndex(index, query).some((result) => result.id === itemId));
  }
  assert.equal(getVaultStatistics(data).total, releaseInputs.length);
  assert.equal(Object.keys(getVaultStatistics(data).byType).length, 8);
  assert.equal(JSON.stringify(index).includes(changedPassword), false);

  const backup = JSON.stringify(createBackup(stored));
  const opened = await unlockVault(masterPassword, parseBackup(backup).envelope);
  validateV3Data(opened.data);
  assert.deepEqual(opened.data, data);
  const restored = mergeBackupData(empty(), opened.data);
  assert.deepEqual(restored.data, data);
  assert.equal(mergeBackupData(data, opened.data).changed, false);
  validateV3Data(selectBackupProject(data, bot.id));

  const snapshot = { version: 1, savedAt: 1, vault: { id: "primary", revision, updatedAt: 1, envelope: stored } };
  validateSnapshot(snapshot);
  for (const artifact of [...requests, backup, JSON.stringify(snapshot)]) {
    for (const marker of [masterPassword, changedPassword, "SYNTHETIC-", "JBSWY3DPEHPK3PXP", "synthetic@example.test", ...releaseProjects, ...ids.keys(), "Cloudflare deployment", "memberships", "relationships", "serviceGroups", ...data.projects.map((project) => project.id), ...data.items.map((item) => item.id)]) {
      assert.equal(artifact.includes(marker), false, `Persisted artifact exposed ${marker}`);
    }
  }
  // Plaintext graph sidecars are rejected at every persistent boundary.
  assert.throws(() => parseWriteRequest({ expectedRevision: revision, envelope: stored, projects: data.projects }));
  assert.throws(() => parseBackup(JSON.stringify({ ...JSON.parse(backup), relationships: data.relationships })));
  assert.throws(() => validateSnapshot({ ...snapshot, projects: data.projects }));
  const beforeConflict = stored;
  await assert.rejects(saveRemoteVault(stored, revision - 1, 3), /thiết bị khác/);
  assert.equal(stored, beforeConflict);

  const neighbors = data.items.filter((item) => item.id !== id("Cloudflare Account"));
  assert.equal(await controller.deleteItem(id("Cloudflare Account")), true);
  assert.deepEqual(data.items, neighbors);
  assert.equal(data.relationships.some((link) => [link.sourceId, link.targetId].includes(id("Cloudflare Account"))), false);
  assert.equal(data.memberships.some((link) => link.itemId === id("Cloudflare Account")), false);
  assert.equal(data.serviceMemberships!.some((link) => link.itemId === id("Cloudflare Account")), false);
  validateV3Data(data);
  const beforeLock = revision;
  unlocked = false;
  assert.equal(await controller.deleteItem(github), false);
  assert.equal(await controller.transferProjectItem(github, a.id), false);
  assert.equal(revision, beforeLock);
});

test("release migration preserves V1/V2, all eight types, exact legacy project strings, TOTP and linked IDs", async () => {
  const source = releaseLegacyData();
  const before = structuredClone(source);
  validateVaultData(source);
  const migrated = migrateVaultDataToV3(source);
  assert.deepEqual(source, before);
  assert.deepEqual(migrateVaultDataToV3(structuredClone(source)), migrated);
  assert.equal(migrateVaultDataToV3(migrated), migrated);
  assert.equal(new Set(migrated.items.map((item) => item.type)).size, 8);
  for (const original of source.items) {
    const expected = { ...original } as Record<string, unknown>;
    delete expected.totpId; delete expected.passwordId; delete expected.project;
    if (original.type !== "totp") expected.project = "";
    assert.deepEqual(migrated.items.find((item) => item.id === original.id), expected);
    const project = migrated.projects.find((project) => project.name === original.project)!;
    assert.ok(migrated.memberships.some((link) => link.projectId === project.id && link.itemId === original.id));
  }
  const authenticator = source.items.find((item) => item.type === "totp")!;
  const cloudflare = source.items.find((item) => item.type === "password" && item.serviceName === "Cloudflare")!;
  const recovery = source.items.find((item) => item.type === "recovery_codes")!;
  assert.deepEqual(migrated.relationships, [
    { sourceId: authenticator.id, targetId: cloudflare.id, type: "authenticates" },
    { sourceId: recovery.id, targetId: cloudflare.id, type: "recovery_for" },
    { sourceId: recovery.id, targetId: authenticator.id, type: "recovery_for" },
  ]);
  const migratedTotp = migrated.items.find((item) => item.type === "totp")!;
  for (const timestamp of [1_800_000_000_000, 1_800_000_060_000]) assert.deepEqual(await generateTotp(migratedTotp, timestamp), await generateTotp(authenticator, timestamp));
  const v1 = { version: 1 as const, items: [authenticator] };
  const v1Before = structuredClone(v1);
  assert.deepEqual(migrateVaultDataToV3(v1).items, [migratedTotp]);
  assert.deepEqual(v1, v1Before);
  const variants = ["Legacy Project", " Legacy Project ", "legacy project"];
  const exact = migrateVaultDataToV3({ version: 2, items: variants.map((project, index) => ({ ...source.items[index], project })) });
  assert.deepEqual(exact.projects.map((project) => project.name), variants);
  assert.equal(new Set(exact.projects.map((project) => project.id)).size, 3);
  assert.throws(() => resolveStoredData(migrated, 1));
  assert.throws(() => resolveStoredData(migrated, 2));

  const { session } = await createVault(masterPassword);
  for (const payload of [v1, source, migrated]) {
    const envelope = await sealVault(session, payload);
    assert.equal(envelope.version, 1);
    assert.equal(envelope.kdf.salt, session.salt);
    assert.deepEqual(await decryptVault(session.key, envelope), payload);
  }
});

test("Quick Unlock registered before V3 migration decrypts the complete migrated graph", async () => {
  const { session } = await createVault(masterPassword);
  const source = releaseLegacyData();
  const legacyEnvelope = await sealVault(session, source);
  const rawKey = await deriveVaultKeyMaterial(masterPassword, fromBase64(session.salt));
  const prfOutput = randomBytes(32);
  const prfSalt = randomBytes(32);
  const credentialId = toBase64Url(randomBytes(32));
  let unwrapped: Uint8Array<ArrayBuffer> | undefined;
  try {
    const wrapped = await wrapVaultKey({ prfOutput, prfSalt, credentialId, kdfSalt: session.salt, rawKey });
    const record: QuickUnlockRecord = {
      version: 1, credentialId, prfSalt: toBase64Url(prfSalt), kdfSalt: session.salt,
      ...wrapped, createdAt: 1,
    };
    assert.equal(matchesVaultSalt(record, legacyEnvelope), true);
    const migrated = migrateVaultDataToV3(source);
    const envelope = await sealVault(session, migrated);
    assert.equal(matchesVaultSalt(record, envelope), true);
    unwrapped = await unwrapVaultKey(record, prfOutput);
    const key = await globalThis.crypto.subtle.importKey("raw", unwrapped, { name: "AES-GCM" }, false, ["decrypt"]);
    assert.equal(key.extractable, false);
    assert.deepEqual(await decryptVault(key, envelope), migrated);
    await assert.rejects(unwrapVaultKey(record, randomBytes(32)));
    await assert.rejects(unwrapVaultKey({ ...record, credentialId: toBase64Url(randomBytes(32)) }, prfOutput));
    const serialized = JSON.stringify(record);
    for (const marker of [masterPassword, ...releaseProjects, ...source.items.map((item) => item.id)]) assert.equal(serialized.includes(marker), false);
  } finally {
    rawKey.fill(0);
    prfOutput.fill(0);
    unwrapped?.fill(0);
  }
});
