import assert from "node:assert/strict";
import test from "node:test";

import type { VaultDataV2, VaultItem } from "../src/core/vault/schema/types";
import { calculateStorageUsage, getVaultStatistics } from "../src/modules/dashboard/utils/vault-statistics";
import { analyzeSecurityHealth, findDuplicatePasswords } from "../src/modules/dashboard/utils/security-health";
import { buildSearchIndex, searchIndex, searchVault } from "../src/modules/global-search/utils/search-engine";
import { canQuickCreate } from "../src/components/layout/vault-navigation";

const base = { category: "", project: "", tags: [], favorite: false, createdAt: 1, updatedAt: 1 };
const fixtures: VaultItem[] = [
  { ...base, id: "totp", type: "totp", issuer: "GitHub", account: "dev@example.test", secret: "not-searchable", algorithm: "SHA-1", digits: 6, period: 30 },
  { ...base, id: "pw", type: "password", title: "GitHub", serviceName: "GitHub", websiteUrl: "https://github.com", username: "octo", email: "dev@example.test", password: "weak", notes: "hidden note" },
  { ...base, id: "api", type: "api_key", title: "ToolNet", provider: "ToolNet", keyName: "Production", apiKey: "SECRET_API_KEY", accessToken: "ACCESS_SECRET", refreshToken: "REFRESH_SECRET", clientSecret: "CLIENT_SECRET", environment: "production" },
  { ...base, id: "ssh", type: "ssh", title: "Ubuntu VPS", serverName: "Ubuntu VPS", host: "192.0.2.12", port: 22, username: "root", password: "ssh-pass", privateKey: "PRIVATE", publicKey: "PUBLIC", passphrase: "phrase", provider: "Example", region: "Singapore", notes: "", ipv6: "2001:db8::1", operatingSystem: "Ubuntu 24" },
  { ...base, id: "env", type: "environment", title: "Deployment", projectName: "ToolNet", environment: "production", filename: ".env", variables: [{ key: "DATABASE_URL", value: "postgres://secret" }], rawContent: "DATABASE_URL=postgres://secret\nTOKEN=hidden", notes: "", serviceName: "api", relativePath: "apps/api/.env" },
  { ...base, id: "note", type: "secure_note", title: "hướng dẫn deploy", content: "private body searchable must not appear", format: "plaintext" },
  { ...base, id: "recovery", type: "recovery_codes", title: "GitHub recovery", provider: "GitHub", service: "GitHub", account: "dev", codes: [{ code: "recovery-secret", used: false }], notes: "", username: "octo" },
  { ...base, id: "custom", type: "custom", title: "Custom", fields: [{ key: "Client ID", label: "Client identifier", type: "secret", value: "secret-value", revealed: false, sensitive: true }], notes: "" },
];
const data: VaultDataV2 = { version: 2, items: fixtures };

test("dashboard counts all types, favorites, and deterministic recent items", () => {
  const result = getVaultStatistics(data);
  assert.equal(result.total, 8);
  assert.equal(Object.values(result.byType).reduce((sum, count) => sum + count, 0), 8);
  assert.equal(result.byType.totp, 1);
  assert.deepEqual(result.recent.map((item) => item.id), ["api", "custom", "env", "note", "pw", "recovery", "ssh", "totp"]);
});

test("storage usage uses serialized UTF-8 JSON byte size", () => {
  const usage = calculateStorageUsage({ version: 2, items: [] });
  assert.equal(usage.plaintextJsonBytes, new TextEncoder().encode('{"version":2,"items":[]}').byteLength);
  assert.equal(usage.itemLimit, 1000);
});

test("searches allowed fields across item types, accent-insensitive and ranked", () => {
  assert.equal(searchVault(data, "github")[0].item.id, "pw");
  assert.equal(searchVault(data, "hướng dẫn deploy")[0].item.id, "note");
  assert.equal(searchVault(data, "huong dan deploy")[0].item.id, "note");
  assert.equal(searchVault(data, "DATABASE_URL")[0].item.id, "env");
  assert.equal(searchVault(data, "client identifier")[0].item.id, "custom");
  assert.equal(searchVault(data, "192.0.2")[0].item.id, "ssh");
});

test("search filters combine and secret values and note bodies are excluded", () => {
  assert.deepEqual(searchVault(data, "", { type: "password", favoritesOnly: true }), []);
  assert.equal(searchVault(data, "toolnet", { project: "no match" }).length, 0);
  for (const secret of ["SECRET_API_KEY", "ACCESS_SECRET", "REFRESH_SECRET", "CLIENT_SECRET", "PRIVATE", "ssh-pass", "recovery-secret", "secret-value", "postgres://secret", "private body searchable"]) {
    assert.equal(searchVault(data, secret).length, 0, `must not search secret: ${secret}`);
  }
});

test("built search index contains allowed metadata only", () => {
  const index = JSON.stringify(buildSearchIndex(data));
  for (const secret of ["not-searchable", "SECRET_API_KEY", "ACCESS_SECRET", "REFRESH_SECRET", "CLIENT_SECRET", "ssh-pass", "PRIVATE", "PUBLIC", "phrase", "postgres://secret", "hidden", "private body searchable", "recovery-secret", "secret-value"]) {
    assert.equal(index.includes(secret), false, `search index must not contain ${secret}`);
  }
  assert.equal(searchIndex(buildSearchIndex(data), "DATABASE_URL")[0]?.id, "env");
  assert.equal(JSON.stringify(searchVault(data, "github")).includes("weak"), false);
});

test("quick create never silently migrates V1 or bypasses the Schema V2 write gate", () => {
  assert.equal(canQuickCreate("totp", 2, false), true);
  assert.equal(canQuickCreate("password", 1, true), false);
  assert.equal(canQuickCreate("password", 2, false), false);
  assert.equal(canQuickCreate("password", 2, true), true);
});

test("duplicate passwords use exact equality without normalization", () => {
  const passwords = fixtures.filter((item) => item.type === "password");
  if (passwords[0]?.type !== "password") return assert.fail("fixture mismatch");
  const second = { ...passwords[0], id: "pw2", title: "Another", password: "weak " };
  assert.equal(findDuplicatePasswords([...passwords, second]).length, 0);
  assert.deepEqual(findDuplicatePasswords([...passwords, { ...second, password: "weak" }])[0].itemIds, ["pw", "pw2"]);
});

test("health output contains weak password advisories and no plaintext values", () => {
  const health = analyzeSecurityHealth(data, Date.now());
  assert.equal(health.weakPasswords.length, 1);
  assert.equal(JSON.stringify(health).includes('"weak"'), false);
  assert.equal(JSON.stringify(health).includes("SECRET_API_KEY"), false);
});
