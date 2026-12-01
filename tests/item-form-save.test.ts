import test from "node:test";
import assert from "node:assert/strict";
import { itemFormCandidate } from "../src/components/vault/item-form-save";
import { createProject } from "../src/core/vault/projects/operations";
import { createItemV3 } from "../src/core/vault/operations/v3";
import { createItemRelationship } from "../src/core/vault/relationships/operations";
import { saveServiceGroup, changeServiceItems } from "../src/core/vault/services/operations";
import { changeProjectItems } from "../src/core/vault/projects/workspace";
import { validateV3Data } from "../src/core/vault/validation/validate";
import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import type { NewVaultItem, VaultDataV3 } from "../src/core/vault/schema/types";

const metadata = { title: "Synthetic form", category: "", project: "", tags: [], favorite: false };
const exact = "  Synthetic·credential!\n$'\\\"  ";
const password: NewVaultItem = { ...metadata, type: "password", serviceName: "GitHub", username: "", email: "", websiteUrl: "", password: exact, notes: "" };
const totp: NewVaultItem = { type: "totp", issuer: "GitHub", account: "synthetic@example.test", secret: "JBSWY3DPEHPK3PXP", category: "", algorithm: "SHA-1", digits: 6, period: 30, favorite: false };

function fixture(): VaultDataV3 {
  let data: VaultDataV3 = { version: 3, items: [], projects: [], memberships: [], relationships: [] };
  for (const name of ["A", "B"]) data = createProject(data, { name, icon: "folder", pinned: false, favorite: false, archived: false });
  return createItemV3(data, totp);
}

test("form saves a credential, multiple project memberships and links in one immutable candidate", () => {
  const data = fixture();
  const before = structuredClone(data);
  const next = itemFormCandidate(data, password, { projectIds: data.projects.map((project) => project.id), linkedIds: [data.items[0].id] });
  validateV3Data(next);
  const item = next.items.at(-1)!;
  assert.equal(item.type === "password" && item.password, exact);
  assert.equal(next.items.length, 2);
  assert.equal(next.memberships.filter((link) => link.itemId === item.id).length, 2);
  assert.equal(next.relationships.some((link) => link.sourceId === item.id && link.targetId === data.items[0].id && link.type === "related_to"), true);
  assert.deepEqual(data, before);
});

test("editing preserves stable IDs and existing typed links while changing project selection", () => {
  const data = fixture();
  let next = itemFormCandidate(data, { ...password, totpId: data.items[0].id }, { projectIds: data.projects.map((project) => project.id), linkedIds: [] });
  const item = next.items.at(-1)!;
  const links = structuredClone(next.relationships);
  next = itemFormCandidate(next, { ...password, password: `${exact}updated`, totpId: data.items[0].id }, { itemId: item.id, projectIds: [data.projects[1].id], linkedIds: [] });
  assert.equal(next.items.length, 2);
  assert.equal(next.items.at(-1)!.id, item.id);
  assert.deepEqual(next.relationships, links);
  assert.deepEqual(next.memberships.filter((link) => link.itemId === item.id).map((link) => link.projectId), [data.projects[1].id]);
  assert.equal(next.items.at(-1)!.type === "password" && (next.items.at(-1) as typeof item & { password: string }).password, `${exact}updated`);
});

test("invalid or deleted project/link selection cannot mutate any part of the source", () => {
  const data = fixture(); const before = structuredClone(data);
  assert.throws(() => itemFormCandidate(data, password, { projectIds: ["missing"], linkedIds: [] }));
  assert.throws(() => itemFormCandidate(data, password, { projectIds: [data.projects[0].id], linkedIds: ["missing"] }));
  assert.throws(() => itemFormCandidate(data, password, { itemId: "deleted", projectIds: [], linkedIds: [] }));
  assert.deepEqual(data, before);
});

test("project selection preserves a service membership while moving between the group's projects", () => {
  let data = fixture();
  data = createItemV3(data, password);
  const id = data.items.at(-1)!.id;
  const projectIds = data.projects.map((project) => project.id);
  data = saveServiceGroup(data, { name: "Synthetic group", provider: "Neon", projectIds });
  const groupId = data.serviceGroups![0].id;
  data = changeServiceItems(data, groupId, [id]);
  data = changeProjectItems(data, projectIds[1], [], [id]);
  const next = itemFormCandidate(data, password, { itemId: id, projectIds: [projectIds[1]], linkedIds: [] });
  assert.deepEqual(next.memberships.filter((link) => link.itemId === id).map((link) => link.projectId), [projectIds[1]]);
  assert.deepEqual(next.serviceMemberships, data.serviceMemberships);
  const related = itemFormCandidate(data, totp, { projectIds, linkedIds: [], related: { sourceId: id, type: "authenticates", projectIds: [projectIds[0]], groupId } });
  assert.equal(related.memberships.filter((link) => link.itemId === related.items.at(-1)!.id).length, 2);
  assert.equal(related.serviceMemberships!.some((link) => link.itemId === related.items.at(-1)!.id && link.groupId === groupId), true);
});

test("creating an item in a service group commits its item, project and group memberships together", () => {
  let data = fixture();
  data = saveServiceGroup(data, { name: "Neon Production", provider: "Neon", projectIds: data.projects.map((project) => project.id) });
  const groupId = data.serviceGroups![0].id;
  const next = itemFormCandidate(data, password, { projectIds: data.projects.map((project) => project.id), linkedIds: [], groupId });
  const created = next.items.at(-1)!;
  validateV3Data(next);
  assert.equal(next.items.filter((item) => item.type === "password" && item.title === password.title).length, 1);
  assert.deepEqual(next.memberships.filter((link) => link.itemId === created.id).map((link) => link.projectId), data.projects.map((project) => project.id));
  assert.deepEqual(next.serviceMemberships?.filter((link) => link.itemId === created.id), [{ groupId, itemId: created.id }]);
  assert.equal(data.items.some((item) => item.id === created.id), false, "candidate construction does not mutate the active Vault data");
});

test("all eight form types keep credential bytes with empty optional metadata and multiple projects", () => {
  const data = fixture();
  const inputs: NewVaultItem[] = [totp, password,
    { ...metadata, type: "api_key", provider: "Neon", keyName: "Key", apiKey: exact, environment: "development" },
    { ...metadata, type: "ssh", serverName: "Synthetic", host: "192.0.2.1", username: "root", port: 22, password: exact, privateKey: "", publicKey: "", passphrase: "", provider: "", region: "", notes: "" },
    { ...metadata, type: "environment", projectName: "Synthetic", filename: ".env", environment: "development", rawContent: `TOKEN='${exact}'`, notes: "" },
    { ...metadata, type: "secure_note", content: exact },
    { ...metadata, type: "recovery_codes", service: "GitHub", account: "", notes: "", codes: [{ code: exact, used: false }] },
    { ...metadata, type: "custom", fields: [{ key: "connection", type: "secret", value: exact, revealed: false }], notes: "" },
  ];
  for (const input of inputs) {
    const next = itemFormCandidate(data, input, { projectIds: data.projects.map((project) => project.id), linkedIds: [] });
    const created = next.items.at(-1)!;
    for (const [key, value] of Object.entries(input)) if (key !== "project") assert.deepEqual(created[key as keyof typeof created], value);
    assert.equal(next.memberships.filter((link) => link.itemId === created.id).length, 2);
  }
});

test("related creation and duplicate link choices retain typed relationships without duplication", () => {
  let data = fixture();
  data = createItemV3(data, password);
  const id = data.items.at(-1)!.id;
  data = createItemRelationship(data, data.items[0].id, id, "related_to");
  const next = itemFormCandidate(data, password, { itemId: id, projectIds: [], linkedIds: [data.items[0].id, data.items[0].id] });
  assert.equal(next.relationships.length, 1);
  const related = itemFormCandidate(data, totp, { projectIds: [data.projects[1].id], linkedIds: [], related: { sourceId: id, type: "authenticates", projectIds: [data.projects[0].id] } });
  assert.equal(related.relationships.some((link) => link.sourceId === related.items.at(-1)!.id && link.targetId === id && link.type === "authenticates"), true);
  assert.deepEqual(related.memberships.map((link) => link.projectId), [data.projects[1].id]);
});

test("the complete form candidate persists only through the existing encrypted envelope", async () => {
  const data = fixture();
  const next = itemFormCandidate(data, password, { projectIds: data.projects.map((project) => project.id), linkedIds: [data.items[0].id] });
  const { session } = await createVault("Synthetic-form-master-password-2026!");
  const envelope = await sealVault(session, next);
  assert.equal(JSON.stringify(envelope).includes("Synthetic·credential"), false);
  assert.deepEqual((await unlockVault("Synthetic-form-master-password-2026!", envelope)).data, next);
});

test("explicit group choices add and remove memberships without replacing credential IDs or bytes", () => {
  let data = fixture();
  const projectIds = data.projects.map((project) => project.id);
  data = saveServiceGroup(data, { name: "Shared infrastructure", provider: "Neon", projectIds });
  const groupId = data.serviceGroups![0].id;
  const before = structuredClone(data);
  const created = itemFormCandidate(data, password, { projectIds, groupIds: [groupId], linkedIds: [] });
  const id = created.items.at(-1)!.id;
  validateV3Data(created);
  assert.deepEqual(created.serviceMemberships, [{ groupId, itemId: id }]);
  const removed = itemFormCandidate(created, password, { itemId: id, projectIds, groupIds: [], linkedIds: [] });
  validateV3Data(removed);
  assert.equal(removed.serviceMemberships?.length, 0);
  assert.equal(removed.memberships.filter((link) => link.itemId === id).length, 2);
  const item = removed.items.at(-1)!;
  assert.equal(item.id, id);
  assert.equal(item.type === "password" && item.password, exact);
  assert.deepEqual(data, before);
  assert.throws(() => itemFormCandidate(data, password, { projectIds: [], groupIds: [groupId], linkedIds: [] }));
  assert.throws(() => itemFormCandidate(data, password, { projectIds, groupIds: ["deleted"], linkedIds: [] }));
});
