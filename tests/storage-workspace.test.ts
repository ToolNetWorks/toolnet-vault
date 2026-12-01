import assert from "node:assert/strict";
import test from "node:test";

import type {
  ApiKeyItem,
  CustomItem,
  EnvironmentItem,
  PasswordItem,
  Project,
  RecoveryCodesItem,
  SecureNoteItem,
  ServiceGroup,
  SshItem,
  TotpItem,
  VaultDataV3,
  VaultItem,
} from "../src/core/vault/schema/types";
import {
  DEFAULT_STORAGE_FILTERS,
  STORAGE_ADD_TYPES,
  STORAGE_CATEGORIES,
  STORAGE_TYPES,
  activeFilterCount,
  buildStorageRows,
  copyFieldForItem,
  countStorageByType,
  defaultSortFor,
  filterStorageRows,
  searchStorageRows,
  sortStorageRows,
  storageViewRows,
  type StorageFilters,
} from "../src/components/storage/storage-data";

const day = 24 * 60 * 60 * 1000;
const now = 1_800_000_000_000;
const base = {
  category: "Development",
  project: "",
  tags: [] as string[],
  favorite: false,
  createdAt: now - 10 * day,
  updatedAt: now - day,
};

const projects: Project[] = [
  { id: "p1", name: "Alpha", icon: "code", favorite: false, pinned: false, archived: false, createdAt: 1, updatedAt: 1 },
  { id: "p2", name: "Beta", icon: "box", favorite: false, pinned: false, archived: false, createdAt: 1, updatedAt: 1 },
  { id: "p3", name: "Gamma", icon: "shield", favorite: false, pinned: false, archived: true, createdAt: 1, updatedAt: 1 },
];

const groups: ServiceGroup[] = [
  { id: "g1", name: "GitHub Production", provider: "GitHub", projectIds: ["p1", "p2"], createdAt: 1, updatedAt: 1 },
];

const githubPassword: PasswordItem = {
  ...base,
  id: "password-github",
  type: "password",
  title: "GitHub Personal",
  serviceName: "GitHub",
  websiteUrl: "https://github.com",
  username: "octocat",
  email: "dev@example.test",
  password: "PASSWORD-SECRET-VALUE",
  notes: "PASSWORD-NOTE-SECRET",
  favorite: true,
  tags: ["team", "source"],
  updatedAt: now - 2 * 60 * 60 * 1000,
};

const totpGithub: TotpItem = {
  ...base,
  id: "totp-github",
  type: "totp",
  issuer: "GitHub",
  account: "octocat",
  secret: "TOTP-SECRET-VALUE",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  favorite: true,
};

const items: VaultItem[] = [
  githubPassword,
  totpGithub,
  {
    ...base,
    id: "password-cloudflare",
    type: "password",
    title: "Cloudflare",
    serviceName: "Cloudflare",
    websiteUrl: "https://dash.cloudflare.test",
    username: "admin@example.test",
    email: "",
    password: "CLOUDFLARE-PASSWORD-SECRET",
    notes: "",
    category: "Hosting & Cloud",
    updatedAt: now - 4 * day,
  } satisfies PasswordItem,
  {
    ...base,
    id: "api-neon",
    type: "api_key",
    title: "Neon Production",
    provider: "Neon",
    keyName: "Production",
    apiKey: "API-KEY-SECRET-VALUE",
    environment: "production",
    expirationDate: new Date(now + 5 * day).toISOString().slice(0, 10),
    favorite: true,
    category: "Database",
    tags: ["postgres"],
    updatedAt: now - 12 * 60 * 60 * 1000,
  } satisfies ApiKeyItem,
  {
    ...base,
    id: "api-cloudflare",
    type: "api_key",
    title: "Cloudflare API Token",
    provider: "Cloudflare",
    keyName: "Cache purge",
    apiKey: "CLOUDFLARE-API-SECRET",
    environment: "production",
    expirationDate: new Date(now - 2 * day).toISOString().slice(0, 10),
    category: "Hosting & Cloud",
    updatedAt: now - 6 * day,
  } satisfies ApiKeyItem,
  {
    ...base,
    id: "ssh-singapore",
    type: "ssh",
    title: "VPS Singapore",
    serverName: "VPS Singapore",
    host: "203.0.113.10",
    port: 22,
    username: "deploy",
    password: "SSH-PASSWORD-SECRET",
    privateKey: "SSH-PRIVATE-KEY-SECRET",
    publicKey: "SSH-PUBLIC-KEY",
    passphrase: "SSH-PASSPHRASE-SECRET",
    provider: "DigitalOcean",
    region: "Singapore",
    notes: "",
    operatingSystem: "Ubuntu 24.04",
    authMethod: "ssh_key",
    nextRenewalAt: new Date(now + 20 * day).toISOString().slice(0, 10),
    category: "Hosting & Cloud",
    updatedAt: now - 3 * day,
  } satisfies SshItem,
  {
    ...base,
    id: "ssh-germany",
    type: "ssh",
    title: "VPS Germany",
    serverName: "VPS Germany",
    host: "198.51.100.24",
    port: 2222,
    username: "root",
    password: "",
    privateKey: "SSH-GERMANY-PRIVATE-SECRET",
    publicKey: "",
    passphrase: "",
    provider: "Hetzner",
    region: "Falkenstein",
    notes: "",
    operatingSystem: "Debian 12",
    authMethod: "ssh_key",
    nextRenewalAt: new Date(now + 3 * day).toISOString().slice(0, 10),
    category: "Hosting & Cloud",
    updatedAt: now - 5 * day,
  } satisfies SshItem,
  {
    ...base,
    id: "env-backend",
    type: "environment",
    title: "backend/.env",
    projectName: "Alpha",
    environment: "production",
    filename: ".env",
    relativePath: "backend/.env",
    serviceName: "Backend API",
    rawContent: "DATABASE_URL=ENV-VALUE-SECRET\nAPI_TOKEN=ENV-TOKEN-SECRET\nEMPTY=",
    notes: "",
    category: "Backend",
    updatedAt: now - 8 * 60 * 60 * 1000,
  } satisfies EnvironmentItem,
  {
    ...base,
    id: "note-runbook",
    type: "secure_note",
    title: "Deploy runbook",
    content: "SECURE-NOTE-CONTENT-MUST-NOT-LEAK",
    format: "markdown",
    pinned: true,
    category: "Vận hành",
    updatedAt: now - 45 * 60 * 1000,
  } satisfies SecureNoteItem,
  {
    ...base,
    id: "recovery-github",
    type: "recovery_codes",
    title: "GitHub Recovery Codes",
    service: "GitHub",
    provider: "GitHub",
    account: "octocat",
    username: "octocat",
    email: "dev@example.test",
    codes: Array.from({ length: 10 }, (_, index) => ({ id: `code-${index}`, code: `RECOVERY-CODE-SECRET-${index}`, used: index < 8, createdAt: 1 })),
    notes: "",
    updatedAt: now - 7 * day,
  } satisfies RecoveryCodesItem,
  {
    ...base,
    id: "custom-database",
    type: "custom",
    title: "Database connection",
    fields: [
      { id: "host", key: "host", label: "Host", type: "text", value: "db.example.test", revealed: true },
      { id: "user", key: "username", label: "Username", type: "text", value: "fixture", revealed: true },
      { id: "password", key: "password", label: "Password", type: "password", value: "CUSTOM-SECRET-VALUE", revealed: false, sensitive: true },
    ],
    notes: "",
    category: "Database",
    updatedAt: now - 9 * day,
  } satisfies CustomItem,
];

const data: VaultDataV3 = {
  version: 3,
  projects,
  items,
  memberships: [
    { itemId: "password-github", projectId: "p1" },
    { itemId: "password-github", projectId: "p2" },
    { itemId: "password-github", projectId: "p3" },
    { itemId: "totp-github", projectId: "p1" },
    { itemId: "totp-github", projectId: "p2" },
    { itemId: "totp-github", projectId: "p3" },
    { itemId: "password-cloudflare", projectId: "p1" },
    { itemId: "api-neon", projectId: "p2" },
    { itemId: "ssh-singapore", projectId: "p1" },
    { itemId: "ssh-germany", projectId: "p2" },
    { itemId: "env-backend", projectId: "p1" },
    { itemId: "note-runbook", projectId: "p2" },
    { itemId: "recovery-github", projectId: "p1" },
    { itemId: "custom-database", projectId: "p2" },
  ],
  relationships: [
    { sourceId: "totp-github", targetId: "password-github", type: "authenticates" },
    { sourceId: "recovery-github", targetId: "password-github", type: "recovery_for" },
  ],
  serviceGroups: groups,
  serviceMemberships: [
    { itemId: "password-github", groupId: "g1" },
    { itemId: "ssh-singapore", groupId: "g1" },
  ],
};

const rows = buildStorageRows(data, now);
const filters = (patch: Partial<StorageFilters> = {}): StorageFilters => ({ ...DEFAULT_STORAGE_FILTERS, ...patch });

test("storage rows exclude TOTP, keep one row per shared item, and count each category once", () => {
  assert.equal(rows.length, 10);
  assert.equal(rows.some((row) => (row.type as string) === "totp"), false);
  assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
  assert.equal(rows.filter((row) => row.id === "password-github").length, 1);
  assert.deepEqual(countStorageByType(rows), {
    password: 2,
    api_key: 2,
    ssh: 2,
    environment: 1,
    secure_note: 1,
    recovery_codes: 1,
    custom: 1,
  });
  assert.equal(Object.values(countStorageByType(rows)).reduce((sum, value) => sum + value, 0), rows.length);
  assert.equal(STORAGE_CATEGORIES.length, 7);
  assert.equal(STORAGE_TYPES.length, 7);
  assert.equal(STORAGE_ADD_TYPES.length, 8);
  assert.deepEqual(STORAGE_ADD_TYPES.map((entry) => entry.type), ["password", "totp", "api_key", "ssh", "environment", "secure_note", "recovery_codes", "custom"]);
});

test("shared project memberships are displayed once and unassigned items stay separate", () => {
  const github = rows.find((row) => row.id === "password-github");
  assert.equal(github?.projects.length, 3);
  assert.equal(github?.sharedLabel, "Chia sẻ · 3 projects");
  assert.equal(github?.has2fa, true);
  assert.match(github?.metadata ?? "", /octocat/);
  assert.equal(rows.find((row) => row.id === "api-cloudflare")?.projects.length, 0);
  assert.deepEqual(storageViewRows(rows, "unassigned", []).map((row) => row.id).sort(), ["api-cloudflare"]);
  assert.deepEqual(storageViewRows(rows, "favorites", []).map((row) => row.id).sort(), ["api-neon", "password-github"]);
  assert.deepEqual(storageViewRows(rows, "password", []).map((row) => row.id).sort(), ["password-cloudflare", "password-github"]);
  assert.deepEqual(storageViewRows(rows, "recent", ["ssh-germany", "missing", "password-github", "ssh-germany"]).map((row) => row.id), ["ssh-germany", "password-github"]);
});

test("search indexes permitted metadata only and never credential bodies", () => {
  assert.deepEqual(searchStorageRows(rows, "octocat").map((row) => row.id).sort(), ["password-github", "recovery-github"]);
  assert.deepEqual(searchStorageRows(rows, "neon").map((row) => row.id), ["api-neon"]);
  assert.deepEqual(searchStorageRows(rows, "alpha").map((row) => row.id).sort(), ["env-backend", "password-cloudflare", "password-github", "recovery-github", "ssh-singapore"]);
  assert.deepEqual(searchStorageRows(rows, "van hanh").map((row) => row.id), ["note-runbook"]);
  assert.deepEqual(searchStorageRows(rows, "team").map((row) => row.id), ["password-github"]);
  for (const secret of [
    "PASSWORD-SECRET-VALUE",
    "PASSWORD-NOTE-SECRET",
    "TOTP-SECRET-VALUE",
    "CLOUDFLARE-PASSWORD-SECRET",
    "API-KEY-SECRET-VALUE",
    "CLOUDFLARE-API-SECRET",
    "SSH-PASSWORD-SECRET",
    "SSH-PRIVATE-KEY-SECRET",
    "SSH-GERMANY-PRIVATE-SECRET",
    "SSH-PASSPHRASE-SECRET",
    "ENV-VALUE-SECRET",
    "ENV-TOKEN-SECRET",
    "SECURE-NOTE-CONTENT-MUST-NOT-LEAK",
    "RECOVERY-CODE-SECRET",
    "CUSTOM-SECRET-VALUE",
  ]) assert.equal(searchStorageRows(rows, secret).length, 0, `must not search ${secret}`);
  const serialized = JSON.stringify(rows.map(({ item, ...row }) => { void item; return row; }));
  for (const secret of ["PASSWORD-SECRET-VALUE", "TOTP-SECRET-VALUE", "ENV-VALUE-SECRET", "SECURE-NOTE-CONTENT-MUST-NOT-LEAK", "CUSTOM-SECRET-VALUE"]) {
    assert.equal(serialized.includes(secret), false, `row model must not contain ${secret}`);
  }
});

test("filters combine, respect category-appropriate fields, and never mutate the vault", () => {
  const before = JSON.stringify(data);
  assert.deepEqual(filterStorageRows(rows, filters({ favorite: true })).map((row) => row.id).sort(), ["api-neon", "password-github"]);
  assert.deepEqual(filterStorageRows(rows, filters({ projectId: "p1" })).map((row) => row.id).sort(), ["env-backend", "password-cloudflare", "password-github", "recovery-github", "ssh-singapore"]);
  assert.deepEqual(filterStorageRows(rows, filters({ serviceGroupId: "g1" })).map((row) => row.id).sort(), ["password-github", "ssh-singapore"]);
  assert.deepEqual(filterStorageRows(rows, filters({ environment: "production" })).map((row) => row.id).sort(), ["api-cloudflare", "api-neon", "env-backend"]);
  assert.deepEqual(filterStorageRows(rows, filters({ category: "Vận hành" })).map((row) => row.id), ["note-runbook"]);
  assert.deepEqual(filterStorageRows(rows, filters({ shared: true })).map((row) => row.id), ["password-github"]);
  assert.deepEqual(filterStorageRows(rows, filters({ unassigned: true })).map((row) => row.id), ["api-cloudflare"]);
  assert.deepEqual(filterStorageRows(rows, filters({ expiring: true })).map((row) => row.id).sort(), ["api-neon", "ssh-germany", "ssh-singapore"]);
  assert.deepEqual(filterStorageRows(rows, filters({ expired: true })).map((row) => row.id), ["api-cloudflare"]);
  assert.deepEqual(filterStorageRows(rows, filters({ projectId: "p1", favorite: true })).map((row) => row.id), ["password-github"]);
  assert.deepEqual(filterStorageRows(rows, filters({ type: "ssh" })).map((row) => row.id).sort(), ["ssh-germany", "ssh-singapore"]);
  assert.equal(activeFilterCount(filters()), 0);
  assert.equal(activeFilterCount(filters({ favorite: true, shared: true, projectId: "p1", expiring: true })), 4);
  assert.equal(JSON.stringify(data), before);
});

test("sorting covers names, dates, provider, and expiry without writing data", () => {
  const original = data.items.map((item) => [item.id, item.updatedAt] as const);
  const ascending = sortStorageRows(rows, "name-asc").map((row) => row.title.toLocaleLowerCase("vi"));
  assert.deepEqual(ascending, [...ascending].sort((a, b) => a.localeCompare(b, "vi")));
  const descending = sortStorageRows(rows, "name-desc").map((row) => row.title.toLocaleLowerCase("vi"));
  assert.deepEqual(descending, [...descending].sort((a, b) => b.localeCompare(a, "vi")));
  assert.deepEqual(sortStorageRows(rows, "updated-desc").map((row) => row.id).slice(0, 2), ["note-runbook", "password-github"]);
  assert.deepEqual(sortStorageRows(rows, "created-desc").map((row) => row.item.createdAt), Array(rows.length).fill(base.createdAt));
  assert.equal(sortStorageRows(rows, "provider-asc")[0].id, "env-backend");
  assert.deepEqual(sortStorageRows(rows, "expiry-asc").map((row) => row.id).slice(0, 4), ["api-cloudflare", "ssh-germany", "api-neon", "ssh-singapore"]);
  assert.deepEqual(rows.map((row) => row.id).sort(), filterStorageRows(sortStorageRows(rows, "name-desc"), filters()).map((row) => row.id).sort());
  assert.deepEqual(data.items.map((item) => [item.id, item.updatedAt]), original);
  assert.equal(defaultSortFor("password"), "name-asc");
  assert.equal(defaultSortFor("api_key"), "expiry-asc");
  assert.equal(defaultSortFor("ssh"), "expiry-asc");
  assert.equal(defaultSortFor("secure_note"), "updated-desc");
  assert.equal(defaultSortFor("favorites"), "updated-desc");
});

test("row metadata is category-appropriate and excludes note bodies and ENV values", () => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  assert.match(byId.get("api-neon")?.metadata ?? "", /Production/);
  assert.match(byId.get("api-neon")?.expiryLabel ?? "", /Sắp hết hạn/);
  assert.match(byId.get("api-cloudflare")?.expiryLabel ?? "", /Đã hết hạn/);
  assert.match(byId.get("ssh-singapore")?.metadata ?? "", /Ubuntu 24\.04/);
  assert.match(byId.get("ssh-singapore")?.metadata ?? "", /Singapore/);
  assert.match(byId.get("ssh-singapore")?.expiryLabel ?? "", /Sắp gia hạn/);
  assert.match(byId.get("env-backend")?.metadata ?? "", /Backend API/);
  assert.match(byId.get("env-backend")?.metadata ?? "", /\.env/);
  assert.match(byId.get("env-backend")?.metadata ?? "", /Production/);
  assert.match(byId.get("env-backend")?.metadata ?? "", /3 biến/);
  assert.equal((byId.get("env-backend")?.metadata ?? "").includes("DATABASE_URL"), false);
  assert.equal((byId.get("env-backend")?.metadata ?? "").includes("ENV-VALUE-SECRET"), false);
  assert.match(byId.get("recovery-github")?.metadata ?? "", /2 mã còn lại/);
  assert.match(byId.get("recovery-github")?.metadata ?? "", /Alpha/);
  assert.equal(byId.get("recovery-github")?.recoveryStatus, "low");
  assert.match(byId.get("custom-database")?.metadata ?? "", /3 trường/);
  assert.equal((byId.get("note-runbook")?.metadata ?? "").includes("SECURE-NOTE"), false);
  assert.match(byId.get("note-runbook")?.metadata ?? "", /Cập nhật/);
  assert.match(byId.get("note-runbook")?.metadata ?? "", /Beta/);
  assert.equal(byId.get("note-runbook")?.category, "Vận hành");
  assert.match(byId.get("env-backend")?.metadata ?? "", /Alpha/);
  assert.match(byId.get("api-neon")?.metadata ?? "", /Beta/);
  assert.equal(byId.get("password-github")?.mark, "GH");
  assert.equal(byId.get("api-neon")?.mark, "N");
});

test("copy targets only the primary secret field and never the TOTP seed", () => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  assert.deepEqual(copyFieldForItem(byId.get("password-github")!.item), { value: "PASSWORD-SECRET-VALUE", label: "mật khẩu" });
  assert.deepEqual(copyFieldForItem(byId.get("api-neon")!.item), { value: "API-KEY-SECRET-VALUE", label: "API key" });
  assert.deepEqual(copyFieldForItem(byId.get("ssh-singapore")!.item), { value: "SSH-PRIVATE-KEY-SECRET", label: "private key" });
  assert.deepEqual(copyFieldForItem(byId.get("env-backend")!.item), { value: "DATABASE_URL=ENV-VALUE-SECRET\nAPI_TOKEN=ENV-TOKEN-SECRET\nEMPTY=", label: "nội dung ENV" });
  assert.deepEqual(copyFieldForItem(byId.get("note-runbook")!.item), { value: "SECURE-NOTE-CONTENT-MUST-NOT-LEAK", label: "nội dung ghi chú" });
  assert.deepEqual(copyFieldForItem(byId.get("recovery-github")!.item), { value: "RECOVERY-CODE-SECRET-8\nRECOVERY-CODE-SECRET-9", label: "mã chưa dùng" });
  assert.deepEqual(copyFieldForItem(byId.get("custom-database")!.item), { value: "CUSTOM-SECRET-VALUE", label: "Password" });
  assert.equal(copyFieldForItem(totpGithub), null);
});

test("one thousand items stay a single row each and remain searchable, filterable, and sortable", () => {
  const bulk: VaultItem[] = Array.from({ length: 1000 }, (_, index) => ({
    ...base,
    id: `bulk-${index}`,
    type: "password",
    title: `Account ${String(index).padStart(4, "0")}`,
    serviceName: index % 2 ? "Alpha" : "Beta",
    websiteUrl: "",
    username: `user-${index}@example.test`,
    email: "",
    password: `BULK-SECRET-${index}`,
    notes: "",
    favorite: index % 10 === 0,
    category: index % 3 === 0 ? "Development" : "Operations",
    updatedAt: now - index,
  }));
  const bulkRows = buildStorageRows({ version: 3, projects, items: bulk, memberships: [], relationships: [], serviceGroups: [] }, now);
  assert.equal(bulkRows.length, 1000);
  assert.equal(new Set(bulkRows.map((row) => row.id)).size, 1000);
  assert.equal(searchStorageRows(bulkRows, "account 0999").length, 1);
  assert.equal(filterStorageRows(bulkRows, filters({ favorite: true })).length, 100);
  assert.equal(sortStorageRows(bulkRows, "name-desc").length, 1000);
  assert.equal(searchStorageRows(bulkRows, "BULK-SECRET-999").length, 0);
});
