import test from "node:test";
import assert from "node:assert/strict";
import { createVaultController } from "../src/core/vault/controller";
import { removeAccount } from "../src/core/vault/data";
import { createProject, deleteProject, updateProject, removeItemFromProject } from "../src/core/vault/projects/operations";
import { createItemInProject } from "../src/core/vault/projects/workspace";
import { createItemV3, deleteItemV3, updateItemV3 } from "../src/core/vault/operations/v3";
import { saveServiceGroup, deleteServiceGroup, changeServiceItems, createRelatedItem, transferProjectItem } from "../src/core/vault/services/operations";
import { createItemRelationship, removeItemRelationship } from "../src/core/vault/relationships/operations";
import { getRelatedItems } from "../src/core/vault/relationships/selectors";
import { getItemById } from "../src/core/vault/selectors/selectors";
import { validateV3Data } from "../src/core/vault/validation/validate";
import { suggestLinkItems, serviceWorkspaceGroups, relationshipEndpoints, SERVICE_PROVIDERS } from "../src/modules/smart-linking/utils/linking";
import { selectBackupProject, selectBackupSubset } from "../src/core/backup/select";
import { mergeBackupData } from "../src/core/backup/merge";
import { canWriteSchemaV3 } from "../src/core/vault/migrations/migrate";
import { isWriteProtocolAllowed, minimumWriteProtocol, parseWriteProtocol, writeProtocolForSchema } from "../src/core/sync/protocol";
import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import type { NewVaultItem, VaultDataV3 } from "../src/core/vault/schema/types";

const metadata = { title: "Synthetic account", category: "", project: "", tags: [], favorite: false };
const password: NewVaultItem = { ...metadata, type: "password", serviceName: "Neon", username: "synthetic", email: "", websiteUrl: "", password: "synthetic-password-11-3", notes: "" };
const api: NewVaultItem = { ...metadata, title: "Synthetic API", type: "api_key", provider: "Neon", keyName: "Personal", apiKey: "synthetic-api-secret-11-3", environment: "development" };
const totp: NewVaultItem = { type: "totp", issuer: "Neon", account: "synthetic@example.test", secret: "JBSWY3DPEHPK3PXP", category: "", algorithm: "SHA-1", digits: 6, period: 30, favorite: false };
const recovery: NewVaultItem = { ...metadata, title: "Synthetic recovery", type: "recovery_codes", service: "Neon", account: "synthetic", codes: [{ code: "synthetic-recovery-11-3", used: false }], notes: "" };

function fixture(): VaultDataV3 {
  let data: VaultDataV3 = { version: 3, items: [], projects: [], memberships: [], relationships: [] };
  for (const name of ["Project A", "Project B", "Project C"]) data = createProject(data, { name, icon: "folder", favorite: false, pinned: false, archived: false }, 1);
  for (const input of [password, api, totp, recovery]) data = createItemInProject(data, input, data.projects[0].id);
  return data;
}
function grouped() {
  let data = fixture();
  for (const name of ["Production DB", "Staging DB"]) data = saveServiceGroup(data, { name, provider: "Neon", projectIds: [data.projects[0].id] }, undefined, 1);
  data = changeServiceItems(data, data.serviceGroups![0].id, [data.items[0].id]);
  data = changeServiceItems(data, data.serviceGroups![1].id, [data.items[1].id]);
  return data;
}

test("removing an item leaves no dangling service membership", () => {
  let data = grouped();
  const itemId = data.items[0].id;
  const groupId = data.serviceGroups![0].id;
  assert.ok(data.serviceMemberships!.some((link) => link.groupId === groupId && link.itemId === itemId));
  data = removeAccount(data, itemId);
  validateV3Data(data);
  assert.equal(data.items.some((item) => item.id === itemId), false);
  assert.equal(data.serviceMemberships!.some((link) => link.itemId === itemId), false);
  assert.ok(data.serviceMemberships!.some((link) => link.itemId === data.items[0].id), "Other service memberships remain");
  assert.ok(data.serviceGroups!.some((group) => group.id === groupId), "The service group itself is preserved");
});

test("stable service groups keep same-provider accounts separate and share originals across projects", () => {
  let data = grouped();
  const original = data.items;
  const [production, staging] = data.serviceGroups!;
  assert.notEqual(production.id, staging.id);
  for (const provider of ["GitHub", "Neon", "Cloudflare", "DigitalOcean", "PostgreSQL", "Custom Provider"]) assert.ok(SERVICE_PROVIDERS.includes(provider as typeof SERVICE_PROVIDERS[number]));
  const groups = serviceWorkspaceGroups(data, data.projects[0].id, data.items);
  assert.deepEqual(groups.find((group) => group.key === production.id)!.items.map((item) => item.id), [data.items[0].id]);
  assert.deepEqual(groups.find((group) => group.key === staging.id)!.items.map((item) => item.id), [data.items[1].id]);
  data = saveServiceGroup(data, { name: "Renamed DB", provider: "Neon", projectIds: data.projects.slice(0, 2).map((project) => project.id) }, production.id);
  assert.equal(data.serviceGroups![1].id, production.id);
  assert.deepEqual(data.items, original);
  assert.ok(data.memberships.some((link) => link.projectId === data.projects[1].id && link.itemId === data.items[0].id));
  assert.equal(serviceWorkspaceGroups(data, data.projects[1].id, [data.items[0]])[0].items[0].id, data.items[0].id);
});

test("related creation commits original, relationship, project and service memberships atomically", async () => {
  let data = grouped(); let writes = 0;
  const [group] = data.serviceGroups!;
  const controller = createVaultController({ read: () => data, canUse: () => true, isBusy: () => false, migrateToV2: async () => false, write: async (next) => { writes++; validateV3Data(next); data = next; return true; } });
  const sourceId = data.items[0].id;
  const created = await controller.createRelatedItem(api, { sourceId, projectIds: [data.projects[0].id, data.projects[1].id], groupId: group.id, type: "token_for" });
  assert.ok(created); assert.equal(writes, 1);
  assert.ok(data.relationships.some((link) => link.sourceId === created.id && link.targetId === sourceId));
  assert.equal(data.memberships.filter((link) => link.itemId === created.id).length, 2);
  assert.ok(data.serviceMemberships!.some((link) => link.groupId === group.id && link.itemId === created.id));
  const before = data;
  await assert.rejects(controller.createRelatedItem(api, { sourceId, projectIds: ["deleted-project"], type: "related_to" }));
  assert.equal(data, before); assert.equal(writes, 1);
});

test("renaming a shared group preserves explicit project unlinking", () => {
  let data = grouped();
  const groupId = data.serviceGroups![0].id;
  const projectIds = data.projects.slice(0, 2).map((project) => project.id);
  const itemId = data.items[0].id;
  data = saveServiceGroup(data, { name: "Shared DB", provider: "Neon", projectIds }, groupId);
  data = removeItemFromProject(data, projectIds[0], itemId);
  const memberships = data.memberships;
  data = saveServiceGroup(data, { name: "Renamed shared DB", provider: "Custom Provider", projectIds }, groupId);
  assert.deepEqual(data.memberships, memberships);
  assert.ok(data.serviceMemberships!.some((link) => link.groupId === groupId && link.itemId === itemId));
  assert.equal(data.serviceGroups!.find((group) => group.id === groupId)!.name, "Renamed shared DB");
  validateV3Data(data);
});

test("related Authenticator and Recovery use the existing canonical legacy link architecture", () => {
  let data = fixture();
  const accountId = data.items[0].id;
  data = createRelatedItem(data, totp, { sourceId: accountId, projectIds: [], type: "authenticates" });
  const totpId = data.items.at(-1)!.id;
  assert.equal((getItemById(data, accountId) as { totpId?: string }).totpId, totpId);
  data = createRelatedItem(data, recovery, { sourceId: accountId, projectIds: [], type: "recovery_for" });
  assert.equal((getItemById(data, data.items.at(-1)!.id) as { passwordId?: string }).passwordId, accountId);
  assert.deepEqual(relationshipEndpoints(data, accountId, totpId, "authenticates"), { sourceId: totpId, targetId: accountId });
  assert.ok(data.items.every((item) => !("totpId" in item) && !("passwordId" in item)));
});

test("shared edits and renames retain every graph reference and all existing TOTP/Recovery links", () => {
  let data = grouped();
  const [account, , authenticator, codes] = data.items;
  data = createItemRelationship(data, authenticator.id, account.id, "authenticates");
  data = createItemV3(data, { ...totp, account: "second@example.test" });
  data = createItemRelationship(data, data.items.at(-1)!.id, account.id, "authenticates");
  data = createItemRelationship(data, codes.id, account.id, "recovery_for");
  data = createItemRelationship(data, codes.id, authenticator.id, "recovery_for");
  const links = data.relationships;
  data = transferProjectItem(data, account.id, data.projects[1].id);
  data = updateProject(data, data.projects[0].id, { name: "Renamed Project" });
  data = updateItemV3(data, account.id, { title: "Renamed account", password: "changed-original", totpId: authenticator.id });
  data = updateItemV3(data, codes.id, { notes: "changed note", passwordId: account.id });
  assert.deepEqual(data.relationships, links);
  assert.equal(data.memberships.filter((link) => link.itemId === account.id).length, 2);
  assert.equal(data.serviceMemberships!.filter((link) => link.itemId === account.id).length, 1);
});

test("cross-module links navigate both directions; unlink never deletes either credential", () => {
  const data = grouped(); const [source, target] = data.items;
  const linked = createItemRelationship(data, source.id, target.id, "related_to");
  assert.equal(getRelatedItems(linked, source.id)[0].id, target.id);
  assert.equal(getRelatedItems(linked, target.id)[0].id, source.id);
  assert.throws(() => createItemRelationship(linked, target.id, source.id, "related_to"));
  assert.throws(() => createItemRelationship(linked, source.id, source.id, "related_to"));
  assert.throws(() => createItemRelationship(linked, source.id, "deleted", "related_to"));
  assert.deepEqual(removeItemRelationship(linked, source.id, target.id, "related_to").items, data.items);
});

test("legacy selections can switch to an already-linked TOTP without duplicates or losing other relations", () => {
  let data = fixture();
  const [account, , first, codes] = data.items;
  data = createItemV3(data, { ...totp, account: "second@example.test" });
  const second = data.items.at(-1)!;
  for (const authenticator of [first, second]) {
    data = createItemRelationship(data, authenticator.id, account.id, "authenticates");
    data = createItemRelationship(data, codes.id, authenticator.id, "recovery_for");
  }
  data = createItemRelationship(data, codes.id, account.id, "recovery_for");
  data = updateItemV3(data, account.id, { totpId: second.id });
  data = updateItemV3(data, codes.id, { totpId: second.id });
  assert.equal(data.relationships.filter((link) => link.type === "authenticates").length, 1);
  assert.equal(data.relationships.filter((link) => link.sourceId === codes.id).length, 2);
  assert.equal((getItemById(data, account.id) as { totpId?: string }).totpId, second.id);
  assert.throws(() => updateItemV3(data, account.id, { totpId: codes.id }));
  assert.throws(() => updateItemV3(data, codes.id, { passwordId: second.id }));
  validateV3Data(data);
});

test("metadata suggestions prioritize provider/project and implement all filters without secret results", () => {
  let data = grouped(); const sourceId = data.items[0].id;
  data = createItemV3(data, { ...api, title: "Other provider", provider: "Cloudflare", favorite: true });
  const other = data.items.at(-1)!;
  assert.equal(suggestLinkItems(data, sourceId).at(-1)!.id, other.id);
  assert.equal(suggestLinkItems(data, sourceId, { favorite: true })[0].id, other.id);
  assert.equal(suggestLinkItems(data, sourceId, { projectId: data.projects[1].id }).length, 0);
  assert.equal(suggestLinkItems(data, sourceId, { provider: "neon", type: "api_key" }).length, 1);
  data = createItemRelationship(data, sourceId, data.items[1].id, "related_to");
  assert.equal(suggestLinkItems(data, sourceId, { type: "api_key", unlinked: true }).length, 1);
  assert.ok(suggestLinkItems(data, sourceId).every((entry) => entry.id !== sourceId));
  for (const secret of ["synthetic-password-11-3", "synthetic-api-secret-11-3", "JBSWY3DPEHPK3PXP", "synthetic-recovery-11-3"]) {
    assert.equal(suggestLinkItems(data, sourceId, { query: secret }).length, 0);
    assert.equal(JSON.stringify(suggestLinkItems(data, sourceId)).includes(secret), false);
  }
});

test("project move/share/unlink and group deletion keep original items and clean only invalid memberships", () => {
  let data = grouped(); const original = data.items; const id = data.items[0].id;
  const [a, b, c] = data.projects;
  data = transferProjectItem(data, id, b.id);
  data = transferProjectItem(data, id, c.id, a.id);
  assert.deepEqual(data.memberships.filter((link) => link.itemId === id).map((link) => link.projectId).sort(), [b.id, c.id].sort());
  assert.equal(data.serviceMemberships!.some((link) => link.itemId === id), false);
  data = removeItemFromProject(data, b.id, id);
  assert.deepEqual(data.items, original);
  const deleted = deleteServiceGroup(data, data.serviceGroups![0].id);
  assert.deepEqual(deleted.items, original); assert.deepEqual(deleted.memberships, data.memberships);
  assert.throws(() => transferProjectItem(data, id, c.id, c.id));
  assert.throws(() => transferProjectItem(data, id, b.id, a.id));
});

test("permanent item/project deletion cleans service links and graph edges without deleting neighbors", () => {
  let data = grouped(); const [account, token] = data.items;
  data = createItemRelationship(data, account.id, token.id, "related_to");
  const deleted = deleteItemV3(data, account.id);
  validateV3Data(deleted);
  assert.equal(deleted.relationships.length, 0); assert.equal(deleted.items.length, data.items.length - 1);
  assert.equal(deleted.serviceMemberships!.some((link) => link.itemId === account.id), false);
  const projectDeleted = deleteProject(data, data.projects[0].id);
  assert.deepEqual(projectDeleted.items, data.items); assert.equal(projectDeleted.serviceGroups!.length, 0); assert.equal(projectDeleted.serviceMemberships!.length, 0);
});

test("strict extension validation and protocol 4 protect older clients; new metadata remains opt-in", () => {
  const data = grouped(); validateV3Data(data);
  for (const patch of [{ serviceMemberships: undefined }, { serviceGroups: undefined }, { extraGraph: [] }, { serviceGroups: [{ ...data.serviceGroups![0], projectIds: ["missing"] }] }, { serviceMemberships: [{ groupId: "missing", itemId: data.items[0].id }] }]) assert.throws(() => validateV3Data({ ...data, ...patch }));
  const priorV3Keys = ["version", "items", "projects", "memberships", "relationships"];
  assert.equal(Object.keys(data).every((key) => priorV3Keys.includes(key)), false, "11.2 strict five-key validators reject the extension");
  assert.equal(parseWriteProtocol("4"), 4); assert.equal(writeProtocolForSchema(3), 4);
  assert.equal(isWriteProtocolAllowed(3, minimumWriteProtocol("4")), false);
  assert.equal(isWriteProtocolAllowed(4, minimumWriteProtocol("4")), true);
  const oldV3 = process.env.NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE; const oldSmart = process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE;
  try {
    process.env.NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE = "true"; delete process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE;
    assert.equal(canWriteSchemaV3(data), false); assert.equal(canWriteSchemaV3(fixture()), true);
    process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE = "true"; assert.equal(canWriteSchemaV3(data), true);
  } finally {
    if (oldV3 === undefined) delete process.env.NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE; else process.env.NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE = oldV3;
    if (oldSmart === undefined) delete process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE; else process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE = oldSmart;
  }
});

test("backup selection/restore retains service identity and remaps collisions without cross-account merging", () => {
  let data = grouped();
  data = createItemRelationship(data, data.items[0].id, data.items[1].id, "related_to");
  const subset = selectBackupSubset(data, [data.items[0].id]); validateV3Data(subset);
  assert.equal(subset.items.length, 1); assert.equal(subset.serviceMemberships!.length, 1); assert.equal(subset.relationships.length, 0);
  const projectBackup = selectBackupProject(data, data.projects[0].id); validateV3Data(projectBackup);
  assert.equal(projectBackup.serviceGroups!.length, 2);
  const empty: VaultDataV3 = { version: 3, items: [], projects: [], memberships: [], relationships: [] };
  const restored = mergeBackupData(empty, data).data; validateV3Data(restored); assert.deepEqual(restored, data);
  const collision = { ...data, serviceGroups: data.serviceGroups!.map((group) => ({ ...group, name: `${group.name} other account` })) };
  const merged = mergeBackupData(data, collision).data; validateV3Data(merged);
  assert.equal(merged.items.length, data.items.length); assert.equal(merged.serviceGroups!.length, 4);
  assert.equal(new Set(merged.serviceGroups!.map((group) => group.id)).size, 4);
  assert.equal(merged.serviceMemberships!.length, 4);
});

test("failed/stale/locked controller writes never publish a partial related item or transfer", async () => {
  let data = grouped(); const before = data; let allowed = true; let busy = false; let writes = 0;
  const controller = createVaultController({ read: () => data, canUse: () => allowed, isBusy: () => busy, migrateToV2: async () => false, write: async () => { writes++; return false; } });
  const options = { sourceId: data.items[0].id, projectIds: [data.projects[0].id], type: "related_to" as const };
  assert.equal(await controller.createRelatedItem(api, options), null);
  assert.equal(await controller.transferProjectItem(data.items[0].id, data.projects[1].id), false);
  assert.equal(data, before); assert.equal(writes, 2);
  allowed = false; assert.equal(await controller.createRelatedItem(api, options), null);
  assert.equal(await controller.saveServiceGroup({ name: "Blocked", provider: "Neon", projectIds: options.projectIds }), false);
  allowed = true; busy = true; assert.equal(await controller.createRelatedItem(api, options), null); assert.equal(writes, 2);
  data = before;
});

test("service/project/relationship graph survives encrypted persistence with no plaintext graph", async () => {
  const data = grouped();
  const { session } = await createVault("Synthetic-smart-linking-password-2026!");
  const envelope = await sealVault(session, data);
  for (const value of ["Production DB", "Staging DB", "serviceGroups", "synthetic-password-11-3"]) assert.equal(JSON.stringify(envelope).includes(value), false);
  const opened = await unlockVault("Synthetic-smart-linking-password-2026!", envelope);
  assert.deepEqual(opened.data, data);
});
