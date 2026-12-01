// Synthetic, isolated Storage UI fixture. Never imported by an application route.
import { useCallback, useMemo, useRef, useState } from "react";
import { createVaultController } from "../src/core/vault/controller";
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
  VaultDataWithItems,
  VaultItem,
} from "../src/core/vault/schema/types";

const now = 1796083200000;
const day = 24 * 60 * 60 * 1000;
const common = {
  category: "Công việc",
  project: "",
  tags: [],
  favorite: false,
  createdAt: now - 10 * day,
  updatedAt: now - day,
};

const projects: Project[] = [
  { id: "project-api", name: "ToolNet API", description: "Public API và dashboard.", icon: "code", color: "#3b82f6", favorite: true, pinned: true, archived: false, createdAt: now - 30 * day, updatedAt: now - day },
  { id: "project-bot", name: "ToolNet Service Bot", description: "Bot vận hành và tự động hóa.", icon: "bot", color: "#8b5cf6", favorite: false, pinned: false, archived: false, createdAt: now - 25 * day, updatedAt: now - 2 * day },
  { id: "project-vault", name: "ToolNet Vault", description: "Credential và hạ tầng cá nhân.", icon: "shield", color: "#10b981", favorite: true, pinned: false, archived: false, createdAt: now - 20 * day, updatedAt: now - 3 * day },
];

const serviceGroups: ServiceGroup[] = [
  { id: "group-github", name: "GitHub Production", provider: "GitHub", projectIds: ["project-api", "project-bot", "project-vault"], createdAt: now - 20 * day, updatedAt: now - day },
];

function richFixture(): VaultDataV3 {
  const githubPassword: PasswordItem = {
    ...common,
    id: "item-github",
    type: "password",
    title: "GitHub Personal",
    serviceName: "GitHub",
    websiteUrl: "https://github.com",
    username: "octocat",
    email: "dev@example.test",
    password: "SYNTHETIC-FIXTURE-ONLY",
    notes: "Synthetic fixture note",
    favorite: true,
    category: "Development",
    tags: ["team", "source"],
    updatedAt: now - 2 * 60 * 60 * 1000,
  };
  const githubTotp: TotpItem = {
    ...common,
    id: "item-totp-github",
    type: "totp",
    issuer: "GitHub",
    account: "octocat",
    secret: "JBSWY3DPEHPK3PXP",
    algorithm: "SHA-1",
    digits: 6,
    period: 30,
    favorite: true,
    category: "Development",
    updatedAt: now - 3 * 24 * 60 * 60 * 1000,
  };
  const items: VaultItem[] = [
    githubPassword,
    githubTotp,
    {
      ...common,
      id: "item-cloudflare-password",
      type: "password",
      title: "Cloudflare",
      serviceName: "Cloudflare",
      websiteUrl: "https://dash.cloudflare.com",
      username: "admin@example.test",
      email: "",
      password: "SYNTHETIC-FIXTURE-ONLY",
      notes: "",
      category: "Hosting & Cloud",
      favorite: false,
      updatedAt: now - 4 * day,
    },
    {
      ...common,
      id: "item-long-password",
      type: "password",
      title: "Enterprise Single Sign-On for the International Operations Team",
      serviceName: "Enterprise Single Sign-On for the International Operations Team",
      websiteUrl: "",
      username: "very.long.operations.account.identifier@example.test",
      email: "",
      password: "SYNTHETIC-FIXTURE-ONLY",
      notes: "",
      category: "Công việc",
      updatedAt: now - 8 * day,
    },
    {
      ...common,
      id: "item-neon",
      type: "api_key",
      title: "Neon Production",
      provider: "Neon",
      keyName: "Production",
      apiKey: "SYNTHETIC-FIXTURE-ONLY",
      environment: "production",
      expirationDate: new Date(now + 5 * day).toISOString().slice(0, 10),
      favorite: true,
      category: "Database",
      tags: ["postgres"],
      updatedAt: now - 12 * 60 * 60 * 1000,
    } satisfies ApiKeyItem,
    {
      ...common,
      id: "item-cloudflare-token",
      type: "api_key",
      title: "Cloudflare API Token",
      provider: "Cloudflare",
      keyName: "Cache purge",
      apiKey: "SYNTHETIC-FIXTURE-ONLY",
      environment: "production",
      expirationDate: new Date(now - 2 * day).toISOString().slice(0, 10),
      category: "Hosting & Cloud",
      updatedAt: now - 6 * day,
    },
    {
      ...common,
      id: "item-ssh-sg",
      type: "ssh",
      title: "VPS Singapore",
      serverName: "VPS Singapore",
      host: "203.0.113.10",
      port: 22,
      username: "deploy",
      password: "SYNTHETIC-FIXTURE-ONLY",
      privateKey: "",
      publicKey: "",
      passphrase: "",
      provider: "DigitalOcean",
      region: "Singapore",
      notes: "",
      operatingSystem: "Ubuntu 24.04",
      authMethod: "password",
      nextRenewalAt: new Date(now + 20 * day).toISOString().slice(0, 10),
      favorite: false,
      category: "Hosting & Cloud",
      updatedAt: now - 3 * day,
    } satisfies SshItem,
    {
      ...common,
      id: "item-ssh-de",
      type: "ssh",
      title: "VPS Germany",
      serverName: "VPS Germany",
      host: "198.51.100.24",
      port: 2222,
      username: "root",
      password: "",
      privateKey: "SYNTHETIC-FIXTURE-ONLY",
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
      ...common,
      id: "item-env-core",
      type: "environment",
      title: "backend_core/.env",
      projectName: "ToolNet Service Bot",
      environment: "production",
      filename: ".env",
      relativePath: "backend_core/.env",
      serviceName: "ToolNet Service Bot",
      rawContent: Array.from({ length: 18 }, (_, index) => `SYNTHETIC_VAR_${index + 1}=fixture-value-${index + 1}`).join("\n"),
      notes: "",
      category: "Backend",
      updatedAt: now - 8 * 60 * 60 * 1000,
    } satisfies EnvironmentItem,
    {
      ...common,
      id: "item-env-local",
      type: "environment",
      title: ".env.local",
      projectName: "ToolNet Vault",
      environment: "development",
      filename: ".env.local",
      serviceName: "ToolNet Vault",
      rawContent: "NEXT_PUBLIC_APP_URL=http://localhost:3000\nSYNTHETIC_FLAG=true\nSYNTHETIC_TOKEN=fixture-value",
      notes: "",
      category: "Frontend",
      updatedAt: now - 2 * day,
    } satisfies EnvironmentItem,
    {
      ...common,
      id: "item-note",
      type: "secure_note",
      title: "Deploy runbook",
      content: "Synthetic secure note content. This must never be rendered in the list.",
      format: "markdown",
      pinned: true,
      category: "Vận hành",
      favorite: true,
      updatedAt: now - 45 * 60 * 1000,
    } satisfies SecureNoteItem,
    {
      ...common,
      id: "item-recovery",
      type: "recovery_codes",
      title: "GitHub Recovery Codes",
      service: "GitHub",
      provider: "GitHub",
      account: "octocat",
      username: "octocat",
      email: "dev@example.test",
      codes: Array.from({ length: 10 }, (_, index) => ({ id: `code-${index}`, code: `SYNTHETIC-${index}`, used: index > 7, createdAt: now - 10 * day })),
      notes: "",
      category: "Development",
      updatedAt: now - 7 * day,
    } satisfies RecoveryCodesItem,
    {
      ...common,
      id: "item-custom",
      type: "custom",
      title: "Database connection",
      fields: [
        { id: "field-host", key: "host", label: "Host", type: "text", value: "db.example.test", revealed: true },
        { id: "field-user", key: "username", label: "Username", type: "text", value: "fixture", revealed: true },
        { id: "field-password", key: "password", label: "Password", type: "password", value: "SYNTHETIC-FIXTURE-ONLY", revealed: false, sensitive: true },
      ],
      notes: "",
      category: "Database",
      updatedAt: now - 9 * day,
    } satisfies CustomItem,
  ];
  return {
    version: 3,
    projects,
    items,
    memberships: [
      { itemId: "item-github", projectId: "project-api" },
      { itemId: "item-github", projectId: "project-bot" },
      { itemId: "item-github", projectId: "project-vault" },
      { itemId: "item-totp-github", projectId: "project-api" },
      { itemId: "item-totp-github", projectId: "project-bot" },
      { itemId: "item-totp-github", projectId: "project-vault" },
      { itemId: "item-cloudflare-password", projectId: "project-api" },
      { itemId: "item-neon", projectId: "project-bot" },
      { itemId: "item-cloudflare-token", projectId: "project-api" },
      { itemId: "item-ssh-sg", projectId: "project-api" },
      { itemId: "item-ssh-de", projectId: "project-bot" },
      { itemId: "item-env-core", projectId: "project-bot" },
      { itemId: "item-env-local", projectId: "project-vault" },
      { itemId: "item-note", projectId: "project-vault" },
      { itemId: "item-recovery", projectId: "project-api" },
      { itemId: "item-custom", projectId: "project-vault" },
    ],
    relationships: [
      { sourceId: "item-totp-github", targetId: "item-github", type: "authenticates" },
      { sourceId: "item-recovery", targetId: "item-github", type: "recovery_for" },
      { sourceId: "item-github", targetId: "item-neon", type: "related_to" },
    ],
    serviceGroups,
    serviceMemberships: [
      { itemId: "item-github", groupId: "group-github" },
      { itemId: "item-totp-github", groupId: "group-github" },
    ],
  };
}

function performanceFixture(count: number): VaultDataV3 {
  const typeCycle = ["password", "api_key", "ssh", "environment", "secure_note", "recovery_codes", "custom"] as const;
  const base = common;
  const items: VaultItem[] = Array.from({ length: count }, (_, index) => {
    const type = typeCycle[index % typeCycle.length];
    const title = `${["GitHub", "Neon", "Cloudflare", "Vercel", "VPS", "ENV", "Note", "Recovery", "Custom"][index % 9]} ${index + 1}`;
    const shared = { ...base, id: `perf-${index}`, title, favorite: index % 11 === 0, updatedAt: now - (index % 100) * 60 * 1000, createdAt: now - (index + 1) * 60 * 1000 };
    if (type === "password") return { ...shared, type, serviceName: title, websiteUrl: "", username: `fixture-${index}@example.test`, email: "", password: "SYNTHETIC-FIXTURE-ONLY", notes: "" } satisfies PasswordItem;
    if (type === "api_key") return { ...shared, type, provider: "Neon", keyName: "Production", apiKey: "SYNTHETIC-FIXTURE-ONLY", environment: "production", expirationDate: new Date(now + ((index % 40) - 10) * day).toISOString().slice(0, 10) } satisfies ApiKeyItem;
    if (type === "ssh") return { ...shared, type, serverName: title, host: `203.0.113.${index % 250}`, port: 22, username: "deploy", password: "", privateKey: "", publicKey: "", passphrase: "", provider: "DigitalOcean", region: "Singapore", notes: "", operatingSystem: "Ubuntu 24.04", nextRenewalAt: new Date(now + ((index % 40) - 10) * day).toISOString().slice(0, 10) } satisfies SshItem;
    if (type === "environment") return { ...shared, type, projectName: "Fixture", environment: "production", filename: ".env", serviceName: "Fixture", rawContent: Array.from({ length: 18 }, (_, part) => `FIXTURE_${part}=value`).join("\n"), notes: "" } satisfies EnvironmentItem;
    if (type === "secure_note") return { ...shared, type, content: "Synthetic private body", format: "plaintext" } satisfies SecureNoteItem;
    if (type === "recovery_codes") return { ...shared, type, service: "GitHub", account: "fixture", codes: Array.from({ length: 10 }, (_, part) => ({ id: `code-${index}-${part}`, code: `FIXTURE-${part}`, used: part > 7, createdAt: now })), notes: "" } satisfies RecoveryCodesItem;
    return { ...shared, type: "custom", fields: [{ key: "host", label: "Host", type: "text", value: "fixture", revealed: true }], notes: "" } satisfies CustomItem;
  });
  const projectIds = projects.map((project) => project.id);
  const memberships = items.flatMap((item, index) => index % 5 === 0 ? [] : [{ itemId: item.id, projectId: projectIds[index % projectIds.length] }, ...(index % 17 === 0 ? [{ itemId: item.id, projectId: projectIds[(index + 1) % projectIds.length] }] : [])]);
  return { version: 3, projects, items, memberships, relationships: [], serviceGroups, serviceMemberships: items.filter((_, index) => index % 9 === 0).map((item) => ({ itemId: item.id, groupId: "group-github" })) };
}

export function storageFixture(): VaultDataV3 {
  const search = new URLSearchParams(location.search);
  const mode = search.get("fixture");
  if (mode === "empty") return { version: 3, projects: [], items: [], memberships: [], relationships: [], serviceGroups: [], serviceMemberships: [] };
  if (mode === "perf") {
    const count = Number(search.get("count") ?? 50);
    return performanceFixture(Number.isFinite(count) ? Math.max(0, Math.min(1000, count)) : 50);
  }
  return richFixture();
}

export function useVault() {
  const [data, setData] = useState<VaultDataWithItems | null>(() => storageFixture());
  const quickUnlockReady = new URLSearchParams(location.search).get("quick") === "ready";
  const [revision, setRevision] = useState(1);
  const live = useRef(data);
  const generation = useRef(1);
  const canUse = useCallback(() => live.current !== null && !document.hidden, []);
  const commit = useCallback(async (next: VaultDataWithItems) => {
    if (!live.current) return false;
    if (new URLSearchParams(location.search).has("failSave")) return false;
    live.current = next;
    setData(next);
    setRevision((value) => value + 1);
    return true;
  }, []);
  const read = useCallback(() => live.current, []);
  const getSessionGeneration = useCallback(() => generation.current, []);
  const controller = useMemo(() => createVaultController(() => ({
    read,
    write: commit,
    canUse,
    isBusy: () => false,
    migrateToV2: async () => false,
    migrateToV3: async () => false,
  })), [read, commit, canUse]);
  return {
    ...controller,
    data,
    revision,
    busy: false,
    error: "",
    mode: data ? "open" : "locked",
    schemaVersion: 3,
    v2WriteEnabled: true,
    v3WriteEnabled: true,
    smartLinkingWriteEnabled: true,
    canUse,
    commit,
    getSessionGeneration,
    lock: () => { live.current = null; generation.current++; setData(null); },
    syncStatusLabel: "Đã đồng bộ",
    syncStatus: "synced",
    lastSyncedAt: now,
    autoLockSeconds: 300,
    lockOnAppSwitch: true,
    quickUnlockReady,
    quickUnlockCreatedAt: quickUnlockReady ? now - 3 * day : null,
  };
}
