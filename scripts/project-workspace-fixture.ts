// Synthetic data for the isolated security smoke only; never imported by the app.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { unlockVault, sealVault } from "../src/core/crypto/master-key";
import { migrateVaultDataToV3 } from "../src/core/vault/migrations/projects";
import { createProject } from "../src/core/vault/projects/operations";
import { changeProjectItems, createItemInProject } from "../src/core/vault/projects/workspace";
import { createItemV3 } from "../src/core/vault/operations/v3";
import { validateV3Data, validateVaultData } from "../src/core/vault/validation/validate";

async function main() {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const session = await unlockVault("Synthetic-Smoke-Password-2026!", input.envelope);
  // Earlier V2 smoke deliberately deletes a linked password. Remove that stale
  // synthetic link before this explicit fixture migration; production migration
  // continues to reject dangling legacy references.
  const source = session.data;
  validateVaultData(source);
  if ((input.mode === "prepare" || input.mode === "prepare-migration") && source.version === 2) {
    const ids = new Set(source.items.map((item) => item.id));
    source.items = source.items.map((item) => {
      if (item.type !== "password" && item.type !== "recovery_codes") return item;
      const clean = { ...item };
      if (clean.totpId && !ids.has(clean.totpId)) delete clean.totpId;
      if (clean.type === "recovery_codes" && clean.passwordId && !ids.has(clean.passwordId)) delete clean.passwordId;
      return clean;
    });
  }
  if (input.mode === "prepare-migration") {
    process.stdout.write(JSON.stringify({ envelope: await sealVault(session, source), itemCount: source.items.length }));
    return;
  }
  let data = migrateVaultDataToV3(source);
  if (input.mode === "prepare") {
    for (const name of ["Workspace A", "Workspace B"]) data = createProject(data, { name, icon: "folder", pinned: false, favorite: false, archived: false });
    const [a, b] = data.projects.slice(-2);
    data = createItemInProject(data, { type: "password", title: "Workspace shared account", serviceName: "GitHub", websiteUrl: "", username: "synthetic", email: "", password: "Synthetic-project-password-2026!", notes: "", category: "", project: "", tags: [], favorite: false }, a.id);
    const sharedId = data.items.at(-1)!.id;
    data = changeProjectItems(data, a.id, data.items.map((item) => item.id));
    data = changeProjectItems(data, b.id, [sharedId]);
    data = createItemV3(data, { type: "secure_note", title: "Workspace unassigned note", content: "Synthetic-unassigned-note", category: "", project: "", tags: [], favorite: false });
    const envelope = await sealVault(session, data);
    process.stdout.write(JSON.stringify({ envelope, itemCount: data.items.length }));
    return;
  }
  validateV3Data(data);
  process.stdout.write(JSON.stringify({
    schemaVersion: source.version,
    itemCount: data.items.length,
    projects: data.projects.map((project) => ({ id: project.id, name: project.name, archived: project.archived, pinned: project.pinned, favorite: project.favorite })),
    memberships: data.memberships,
    serviceGroups: data.serviceGroups ?? [],
    serviceMemberships: data.serviceMemberships ?? [],
    relationships: data.relationships,
    items: data.items.map((item) => ({ id: item.id, type: item.type, title: item.type === "totp" ? item.issuer : item.title })),
    authenticators: data.items.flatMap((item) => item.type === "totp" ? [{ id: item.id, issuer: item.issuer, account: item.account, algorithm: item.algorithm, digits: item.digits, period: item.period, favorite: item.favorite, category: item.category, tags: item.tags, createdAt: item.createdAt, updatedAt: item.updatedAt, secretDigest: createHash("sha256").update(item.secret).digest("hex") }] : []),
    sharedCredentialUpdated: data.items.some((item) => item.type === "password" && item.title === "Workspace shared account" && item.password === "Updated-synthetic-shared-credential!"),
  }));
}

void main().catch((cause) => { console.error("Synthetic project fixture failed:", cause instanceof Error ? cause.message : "unknown error"); process.exitCode = 1; });
