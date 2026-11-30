import test from "node:test";
import assert from "node:assert/strict";

import { mergeBackupData } from "../src/core/backup/merge";
import { selectBackupProject, selectBackupSubset } from "../src/core/backup/select";
import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import {
  addItemToProject,
  archiveProject,
  createProject,
  deleteProject,
  removeItemFromProject,
  updateProject,
} from "../src/core/vault/projects/operations";
import {
  getItemProjects,
  getProjectById,
  getProjectItems,
  getProjects,
} from "../src/core/vault/projects/selectors";
import { migrateVaultDataToV3 } from "../src/core/vault/migrations/projects";
import { createItemRelationship, removeItemRelationship } from "../src/core/vault/relationships/operations";
import { getRelatedItemRecords, getRelatedItems } from "../src/core/vault/relationships/selectors";
import { createItemV3, deleteItemV3 } from "../src/core/vault/operations/v3";
import { createVaultController } from "../src/core/vault/controller";
import { validateV2Data, validateVaultData } from "../src/core/vault/validation/validate";
import { isWriteProtocolAllowed, parseWriteProtocol } from "../src/core/sync/protocol";
import { buildSearchIndex, searchIndex } from "../src/modules/global-search/utils/search-engine";
import { getVaultStatistics } from "../src/modules/dashboard/utils/vault-statistics";
import { selectExportItems } from "../src/modules/import-export/utils/export-selection";
import type { VaultDataV2, VaultDataV3, VaultItem } from "../src/core/vault/schema/types";

const totp: VaultItem = {
  id: "totp-1", type: "totp", issuer: "Synthetic", account: "account@example.test",
  secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", category: "Keep category",
  algorithm: "SHA-1", digits: 6, period: 30, favorite: false, createdAt: 1, updatedAt: 2,
};

const password: VaultItem = {
  id: "password-1", type: "password", title: "Synthetic Account", serviceName: "Synthetic",
  websiteUrl: "https://example.test", username: "user", email: "", password: "Synthetic secret value",
  notes: "", category: "Keep category", project: "Exact Project", tags: ["keep-tag"],
  favorite: false, createdAt: 3, updatedAt: 4, totpId: "totp-1",
};

const v2: VaultDataV2 = { version: 2, items: [totp, password] };

function emptyV3(): VaultDataV3 {
  return { version: 3, items: [totp, { ...password, project: "", totpId: undefined } as unknown as VaultItem], projects: [], memberships: [], relationships: [] };
}

test("V2 project and legacy item links migrate deterministically and idempotently", () => {
  const migrated = migrateVaultDataToV3(v2);
  assert.deepEqual(migrateVaultDataToV3(migrated), migrated);
  assert.equal(migrated.projects.length, 1);
  assert.equal(migrated.projects[0].name, "Exact Project");
  assert.equal(migrated.memberships[0].itemId, password.id);
  assert.equal(migrated.items[1].id, password.id);
  assert.equal(migrated.items[1].category, "Keep category");
  assert.deepEqual(migrated.items[1].tags, ["keep-tag"]);
  assert.equal(migrated.items[1].project, "");
  assert.equal("totpId" in migrated.items[1] ? migrated.items[1].totpId : undefined, undefined);
  assert.deepEqual(migrated.relationships, [{ sourceId: "totp-1", targetId: "password-1", type: "authenticates" }]);
});

test("Recovery Code foreign links migrate and dangling legacy links fail closed", () => {
  const recovery: VaultItem = {
    id: "recovery-1", type: "recovery_codes", title: "Synthetic Recovery", service: "Synthetic",
    account: "account", codes: [], notes: "", category: "Recovery", project: "Exact Project",
    tags: [], favorite: false, createdAt: 5, updatedAt: 6, passwordId: "password-1", totpId: "totp-1",
  };
  const source: VaultDataV2 = { version: 2, items: [...v2.items, recovery] };
  const migrated = migrateVaultDataToV3(source);
  assert.equal(migrated.relationships.filter((entry) => entry.type === "recovery_for").length, 2);
  assert.throws(() => migrateVaultDataToV3({
    version: 2,
    items: [totp, { ...password, totpId: "missing" }],
  }), /dangling/i);
});

test("project CRUD, many-to-many membership, and removal preserve shared credentials", () => {
  let data = emptyV3();
  const first = createProject(data, {
    name: "Project A", icon: "folder", favorite: false, pinned: false, archived: false,
  }, 10).projects[0];
  data = { ...data, projects: [first] };
  const second = { ...first, id: "project-b", name: "Project B" };
  data = { ...data, projects: [...data.projects, second] };
  data = addItemToProject(data, first.id, "password-1");
  data = addItemToProject(data, second.id, "password-1");
  assert.equal(getProjectItems(data, first.id)[0].id, "password-1");
  assert.equal(getItemProjects(data, "password-1").length, 2);
  assert.equal(getProjects(data).length, 2);
  assert.equal(getProjectById(data, first.id)?.name, "Project A");
  assert.throws(() => addItemToProject(data, first.id, "password-1"), /đã thuộc/i);

  const updated = updateProject(data, first.id, { description: "metadata" }, 12);
  assert.equal(updated.projects[0].description, "metadata");
  assert.equal(archiveProject(updated, first.id).projects[0].archived, true);
  const removed = removeItemFromProject(data, first.id, "password-1");
  assert.equal(removed.items.some((item) => item.id === "password-1"), true);
  assert.equal(getItemProjects(removed, "password-1").length, 1);
});

test("deleting a project removes its memberships but not its items", () => {
  const initial = emptyV3();
  const project = createProject(initial, {
    name: "Keep items", icon: "folder", favorite: false, pinned: false, archived: false,
  }).projects[0];
  const linked = addItemToProject({ ...initial, projects: [project] }, project.id, "password-1");
  const deleted = deleteProject(linked, project.id);
  assert.equal(deleted.projects.length, 0);
  assert.equal(deleted.memberships.length, 0);
  assert.equal(deleted.items.length, 2);
});

test("relationship CRUD queries both directions and rejects invalid/duplicate links", () => {
  let data = emptyV3();
  data = createItemRelationship(data, "totp-1", "password-1", "authenticates");
  assert.equal(getRelatedItems(data, "password-1")[0].id, "totp-1");
  assert.equal(getRelatedItemRecords(data, "password-1")[0].direction, "incoming");
  assert.throws(() => createItemRelationship(data, "totp-1", "totp-1", "related_to"), /chính nó/i);
  assert.throws(() => createItemRelationship(data, "missing", "password-1", "related_to"), /không tồn tại/i);
  assert.throws(() => createItemRelationship(data, "totp-1", "password-1", "bad" as never));
  assert.throws(() => createItemRelationship(data, "totp-1", "password-1", "authenticates"), /đã tồn tại/i);
  assert.equal(removeItemRelationship(data, "totp-1", "password-1", "authenticates").relationships.length, 0);
});

test("item deletion cleans memberships and relationships atomically without deleting linked items", () => {
  const migrated = migrateVaultDataToV3(v2);
  const projectId = migrated.projects[0].id;
  const linked = addItemToProject(migrated, projectId, "totp-1");
  const deleted = deleteItemV3(linked, "password-1");
  assert.deepEqual(deleted.items.map((item) => item.id), ["totp-1"]);
  assert.equal(deleted.memberships.some((entry) => entry.itemId === "password-1"), false);
  assert.equal(deleted.relationships.length, 0);
});

test("V3 validation rejects duplicate projects/memberships, dangling references and self-links", () => {
  const migrated = migrateVaultDataToV3(v2);
  assert.throws(() => validateVaultData({ ...migrated, projects: [...migrated.projects, migrated.projects[0]] }));
  assert.throws(() => validateVaultData({ ...migrated, memberships: [...migrated.memberships, migrated.memberships[0]] }));
  assert.throws(() => validateVaultData({ ...migrated, memberships: [{ projectId: migrated.projects[0].id, itemId: "missing" }] }));
  assert.throws(() => validateVaultData({ ...migrated, relationships: [{ sourceId: "password-1", targetId: "password-1", type: "related_to" }] }));
});

test("controller routes V3 mutations through one validated write callback", async () => {
  let data = emptyV3();
  let writes = 0;
  const controller = createVaultController({
    read: () => data,
    canUse: () => true,
    isBusy: () => false,
    migrateToV2: async () => false,
    migrateToV3: async () => false,
    write: async (next) => { writes += 1; data = next as VaultDataV3; return true; },
  });
  const project = await controller.createProject({
    name: "Controller", icon: "folder", favorite: false, pinned: false, archived: false,
  });
  assert.ok(project);
  assert.equal(await controller.addItemToProject(project.id, "password-1"), true);
  assert.equal(await controller.createItemRelationship("totp-1", "password-1", "authenticates") !== null, true);
  assert.equal(writes, 3);
  assert.equal(controller.getRelatedItems("password-1").length, 1);
});

test("legacy item creation in V3 converts the old project field into encrypted membership", () => {
  const input = {
    type: "password" as const,
    title: "New legacy form item",
    serviceName: "Synthetic service",
    websiteUrl: "https://example.test",
    username: "new-user",
    email: "",
    password: "Synthetic new secret",
    notes: "",
    category: "Preserve category",
    project: "Legacy form project",
    tags: ["tag"],
    favorite: false,
  };
  const created = createItemV3(emptyV3(), input);
  assert.equal(created.projects[0].name, "Legacy form project");
  assert.deepEqual(created.memberships, [{ projectId: created.projects[0].id, itemId: created.items[2].id }]);
  assert.equal(created.items[2].project, "");
});

test("V3 encrypted backup round-trip retains project metadata without exposing plaintext", async () => {
  const migrated = migrateVaultDataToV3(v2);
  const created = await createVault("Project-Backup-Synthetic-Password-2026!");
  const envelope = await sealVault(created.session, migrated);
  const serializedEnvelope = JSON.stringify(envelope);
  assert.equal(serializedEnvelope.includes("Exact Project"), false);
  assert.equal(serializedEnvelope.includes("Synthetic secret value"), false);
  const restored = await unlockVault("Project-Backup-Synthetic-Password-2026!", envelope);
  validateVaultData(restored.data);
  assert.deepEqual(restored.data, migrated);
});

test("existing metadata search, project facets, and export selection resolve V3 memberships", () => {
  const migrated = migrateVaultDataToV3(v2);
  const projectName = migrated.projects[0].name;
  assert.equal(getVaultStatistics(migrated).projects.includes(projectName), true);
  const index = buildSearchIndex(migrated);
  assert.equal(searchIndex(index, "", { project: projectName }).some((entry) => entry.id === "password-1"), true);
  assert.deepEqual(selectExportItems(migrated, { kind: "project", project: projectName }).map((item) => item.id), ["password-1"]);
});

test("selected-item and project backups retain only in-scope metadata and links", () => {
  const migrated = migrateVaultDataToV3(v2);
  const projectId = migrated.projects[0].id;
  const withSecondProject = {
    ...migrated,
    projects: [...migrated.projects, { ...migrated.projects[0], id: "project-second", name: "Second" }],
    memberships: [
      ...migrated.memberships,
      { projectId: "project-second", itemId: "totp-1" },
    ],
  };
  const selected = selectBackupSubset(withSecondProject, ["password-1"]);
  assert.equal(selected.version, 3);
  if (selected.version !== 3) return;
  assert.deepEqual(selected.projects.map((project) => project.id), [projectId]);
  assert.equal(selected.relationships.length, 0);
  assert.deepEqual(selected.memberships.map((membership) => membership.itemId), ["password-1"]);

  const projectBackup = selectBackupProject(withSecondProject, projectId);
  assert.deepEqual(projectBackup.projects.map((entry) => entry.id), [projectId]);
  assert.deepEqual(projectBackup.items.map((item) => item.id), ["password-1"]);
  assert.equal(projectBackup.relationships.length, 0);
});

test("backup merge preserves same-name distinct projects, remaps collisions, and never overwrites items", () => {
  const project = createProject(emptyV3(), {
    name: "Same name", icon: "folder", favorite: false, pinned: false, archived: false,
  }).projects[0];
  const current: VaultDataV3 = {
    ...emptyV3(),
    projects: [project],
    memberships: [{ projectId: project.id, itemId: "password-1" }],
  };
  const incoming: VaultDataV3 = {
    version: 3,
    items: [{ ...password, id: "incoming-password", password: "Different synthetic value", project: "", totpId: undefined }],
    projects: [project, { ...project, id: "other-project" }],
    memberships: [
      { projectId: project.id, itemId: "incoming-password" },
      { projectId: "other-project", itemId: "incoming-password" },
    ],
    relationships: [],
  };
  const result = mergeBackupData(current, incoming);
  assert.equal(result.data.version, 3);
  if (result.data.version !== 3) return;
  assert.equal(result.data.projects.length, 2);
  assert.equal(result.data.items.find((item) => item.id === "password-1")?.type, "password");
  assert.equal(result.data.items.filter((item) => item.id === "incoming-password").length, 0);
  assert.equal(result.conflicts, 1);
  validateVaultData(result.data);
});

test("V3 is rejected by V2 validators and protocol-2 clients cannot satisfy V3 rollout minimum", () => {
  assert.throws(() => validateV2Data(migrateVaultDataToV3(v2)));
  assert.equal(parseWriteProtocol("3"), 3);
  assert.equal(isWriteProtocolAllowed(2, 3), false);
  assert.equal(isWriteProtocolAllowed(3, 3), true);
});
