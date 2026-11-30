import test from "node:test";
import assert from "node:assert/strict";
import { createVaultController } from "../src/core/vault/controller";
import { createProject, deleteProject, updateProject, archiveProject } from "../src/core/vault/projects/operations";
import { changeProjectItems, createItemInProject } from "../src/core/vault/projects/workspace";
import { getItemProjects, getProjectItems } from "../src/core/vault/projects/selectors";
import { updateItemV3 } from "../src/core/vault/operations/v3";
import { groupWorkspaceItems, visibleProjects, workspaceItems } from "../src/modules/projects/utils/workspace";
import { commitImportItems } from "../src/modules/import-export/utils/import-commit";
import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import { validateV3Data } from "../src/core/vault/validation/validate";
import type { NewVaultItem, VaultDataV3, VaultItem } from "../src/core/vault/schema/types";

const metadata = { title: "Synthetic", category: "", project: "", tags: [], favorite: false };
const inputs: NewVaultItem[] = [
  { type: "totp", issuer: "GitHub", account: "synthetic@example.test", secret: "JBSWY3DPEHPK3PXP", category: "", algorithm: "SHA-1", digits: 6, period: 30, favorite: false },
  { ...metadata, type: "password", serviceName: "GitHub", username: "synthetic", email: "", websiteUrl: "", password: "synthetic-only-password", notes: "" },
  { ...metadata, type: "api_key", provider: "github", keyName: "Synthetic key", apiKey: "synthetic-only-api-key", environment: "development" },
  { ...metadata, type: "ssh", serverName: "Synthetic server", host: "192.0.2.10", port: 22, username: "root", password: "synthetic-ssh", privateKey: "", publicKey: "", passphrase: "", provider: "Cloudflare", region: "", notes: "" },
  { ...metadata, type: "environment", serviceName: "Neon", projectName: "Synthetic", environment: "development", filename: ".env", rawContent: "TOKEN=synthetic-env-secret", notes: "" },
  { ...metadata, type: "secure_note", content: "synthetic-only-note" },
  { ...metadata, type: "recovery_codes", service: "GitHub", account: "synthetic", codes: [{ code: "synthetic-recovery", used: false }], notes: "" },
  { ...metadata, type: "custom", fields: [{ key: "secret", type: "secret", value: "synthetic-custom", revealed: false }], notes: "" },
];

function fixture() {
  let data: VaultDataV3 = { version: 3, items: [], projects: [], memberships: [], relationships: [] };
  data = createProject(data, { name: "A", icon: "folder", pinned: false, favorite: false, archived: false }, 1);
  data = createProject(data, { name: "B", icon: "code", pinned: true, favorite: true, archived: false }, 2);
  for (const input of inputs) data = createItemInProject(data, input, data.projects[0].id);
  return data;
}

test("one project contains all eight types, with collapsible type and case-insensitive service groups", () => {
  const data = fixture();
  const items = workspaceItems(data, data.projects[0].id);
  assert.equal(items.length, 8);
  assert.equal(groupWorkspaceItems(items, "type").length, 8);
  const serviceGroups = groupWorkspaceItems(items, "service");
  assert.equal(serviceGroups.find((group) => group.key === "github")?.items.length, 4);
  assert.equal(groupWorkspaceItems([], "type").length, 0);
  assert.equal(groupWorkspaceItems([], "type", true).length, 8);
});

test("creation uses a stable project ID even when projects have identical names", () => {
  let data = fixture();
  data = updateProject(data, data.projects[1].id, { name: "A" });
  const next = createItemInProject(data, { ...inputs[1], project: "A" }, data.projects[1].id);
  const item = next.items.at(-1)!;
  assert.deepEqual(getItemProjects(next, item.id).map((project) => project.id), [data.projects[1].id]);
  assert.equal(next.projects.length, 2);
  assert.equal(item.project, "");
});

test("bulk linking and unlinking changes memberships once, leaves all credentials and other projects intact", () => {
  const data = fixture();
  const id = data.projects[1].id;
  const next = changeProjectItems(data, id, data.items.map((item) => item.id));
  assert.equal(getProjectItems(next, id).length, 8);
  assert.deepEqual(next.items, data.items);
  assert.equal(changeProjectItems(next, id, [data.items[0].id, data.items[0].id]).memberships.length, 16);
  const removed = changeProjectItems(next, id, [], data.items.map((item) => item.id));
  assert.equal(getProjectItems(removed, id).length, 0);
  assert.equal(getProjectItems(removed, data.projects[0].id).length, 8);
  assert.deepEqual(removed.items, data.items);
  assert.throws(() => changeProjectItems(data, id, [data.items[0].id, "missing"]));
  assert.throws(() => changeProjectItems(data, id, [data.items[0].id], [data.items[0].id]));
  assert.throws(() => createItemInProject(data, inputs[1], "missing"));
  assert.equal(data.memberships.length, 8);
});

test("editing a shared credential changes the original for both projects; deleting a project keeps items", () => {
  const data = fixture();
  const password = data.items.find((item) => item.type === "password")!;
  const shared = changeProjectItems(data, data.projects[1].id, [password.id]);
  const updated = updateItemV3(shared, password.id, { password: "updated-synthetic" });
  for (const project of updated.projects) {
    const item = getProjectItems(updated, project.id).find((item) => item.id === password.id);
    assert.equal(item?.type === "password" && item.password, "updated-synthetic");
  }
  const archived = archiveProject(updated, data.projects[0].id);
  assert.equal(getProjectItems(archived, data.projects[0].id).length, 8);
  const deleted = deleteProject(archived, data.projects[0].id);
  assert.equal(deleted.items.length, 8);
  assert.equal(getItemProjects(deleted, password.id).length, 1);
  assert.equal(workspaceItems(deleted, null).length, 7);
});

test("project search/sort/pin/favorite/archive and item search exclude secrets", () => {
  let data = fixture();
  data = updateProject(data, data.projects[0].id, { description: "Mobile workspace" });
  assert.deepEqual(visibleProjects(data, "mobile", "all", "name").map((project) => project.name), ["A"]);
  assert.deepEqual(visibleProjects(data, "", "all", "name").map((project) => project.name), ["B", "A"]);
  assert.deepEqual(visibleProjects(data, "", "pinned", "count").map((project) => project.name), ["B"]);
  assert.deepEqual(visibleProjects(data, "", "all", "updated", true).map((project) => project.name), ["B"]);
  const archived = archiveProject(data, data.projects[0].id);
  assert.equal(visibleProjects(archived, "", "archived", "name").length, 1);
  assert.equal(visibleProjects(archived, "", "active", "name").length, 1);
  assert.equal(workspaceItems(data, data.projects[0].id, "GitHub").length, 4);
  for (const secret of ["synthetic-only-password", "synthetic-only-api-key", "synthetic-env-secret", "synthetic-only-note", "synthetic-recovery", "synthetic-custom"]) {
    assert.equal(workspaceItems(data, data.projects[0].id, secret).length, 0);
  }
});

test("controller creation plus membership and bulk links each make one encrypted write candidate", async () => {
  let data = fixture();
  let writes = 0;
  let allowed = true;
  let busy = false;
  let succeeds = true;
  const controller = createVaultController({ read: () => data, canUse: () => allowed, isBusy: () => busy, migrateToV2: async () => false,
    write: async (next) => { writes++; validateV3Data(next); if (succeeds) data = next; return succeeds; } });
  const id = data.projects[1].id;
  const item = await controller.createItem(inputs[0], id);
  assert.ok(item);
  assert.equal(writes, 1);
  assert.equal(getItemProjects(data, item.id)[0].id, id);
  assert.equal(await controller.changeProjectItems(id, data.items.map((entry) => entry.id)), true);
  assert.equal(writes, 2);
  const before = data;
  succeeds = false;
  assert.equal(await controller.createItem(inputs[1], id), null);
  assert.equal(data, before);
  assert.equal(await controller.changeProjectItems(id, [], [item.id]), false);
  assert.equal(data, before);
  const writeCount = writes;
  allowed = false;
  assert.equal(await controller.createItem(inputs[1], id), null);
  assert.equal(await controller.changeProjectItems(id, [], [item.id]), false);
  allowed = true; busy = true;
  assert.equal(await controller.changeProjectItems(id, [item.id]), false);
  assert.equal(writes, writeCount);
});

test("an import cannot downgrade or drop a project's encrypted metadata", async () => {
  let writes = 0;
  const report = await commitImportItems({ current: fixture(), items: [{ ...inputs[0], id: "imported", createdAt: 1, updatedAt: 1 } as VaultItem], schemaVersion: 3, v2WriteEnabled: true, canUse: () => true, commit: async () => { writes++; return true; } });
  assert.equal(report.ok, false);
  assert.equal(writes, 0);
});

test("all eight project credentials and memberships survive encrypted persistence without plaintext leakage", async () => {
  const data = fixture();
  const { session } = await createVault("Synthetic-project-manager-password-2026!");
  const envelope = await sealVault(session, data);
  assert.equal(JSON.stringify(envelope).includes("synthetic-only-password"), false);
  const opened = await unlockVault("Synthetic-project-manager-password-2026!", envelope);
  assert.deepEqual(opened.data, data);
});
