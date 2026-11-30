// Synthetic acceptance data only. Never imported by application code.
import type { NewVaultItem, VaultDataV2 } from "../../src/core/vault/schema/types";

export const releaseProjects = ["ToolNet Service Bot", "ToolNet API", "Project A", "Project B"];
const metadata = { category: "Release acceptance", project: "", tags: ["synthetic"], favorite: false };
const account = (service: string, title = `${service} Account`): NewVaultItem => ({
  ...metadata, type: "password", title, serviceName: service, websiteUrl: "",
  username: title, email: "synthetic@example.test", password: `  SYNTHETIC-${title}-password!  `, notes: "",
});
const token = (provider: string): NewVaultItem => ({
  ...metadata, type: "api_key", title: `${provider} API Token`, provider, keyName: `${provider} synthetic token`,
  apiKey: `SYNTHETIC-${provider}-token!`, environment: "development",
});

export const releaseInputs: NewVaultItem[] = [
  account("GitHub"), account("Neon"), account("Neon", "Neon Production DB"), account("Neon", "Neon Staging DB"), account("Cloudflare"),
  token("Cloudflare"),
  { type: "totp", issuer: "Cloudflare", account: "synthetic@example.test", secret: "JBSWY3DPEHPK3PXP", algorithm: "SHA-256", digits: 8, period: 60, category: "Release acceptance", favorite: true },
  token("Render"), token("Vercel"), token("Telegram"),
  { ...metadata, type: "ssh", title: "ToolNet VPS", serverName: "Synthetic VPS", host: "192.0.2.11", port: 22, username: "root", password: "SYNTHETIC-vps-password!", privateKey: "", publicKey: "", passphrase: "", provider: "VPS", region: "", notes: "" },
  { ...metadata, type: "environment", title: "ToolNet ENV", projectName: "ToolNet API", filename: ".env", environment: "development", rawContent: "DATABASE_URL=postgres://synthetic.invalid/db\nBOT_TOKEN=SYNTHETIC-env-token!\n", notes: "" },
  { ...metadata, type: "secure_note", title: "Deployment Notes", content: "SYNTHETIC-deployment-content!", format: "markdown" },
  { ...metadata, type: "recovery_codes", title: "Cloudflare Recovery", service: "Cloudflare", account: "synthetic@example.test", codes: [{ id: "synthetic-code", code: "SYNTHETIC-recovery-code!", used: true, usedAt: 2, createdAt: 1 }], notes: "" },
  { ...metadata, type: "custom", title: "GitHub Repository", fields: [{ id: "synthetic-field", key: "repository", label: "Repository", type: "secret", value: "SYNTHETIC-repository-value!", sensitive: true, revealed: false, order: 0 }], notes: "" },
];

export function releaseLegacyData(): VaultDataV2 {
  const items = releaseInputs.map((input, index) => ({
    ...input, id: `synthetic-release-${index}`, createdAt: index + 1, updatedAt: index + 20,
    project: releaseProjects[index % releaseProjects.length],
  }));
  const authenticator = items.find((item) => item.type === "totp")!;
  const cloudflare = items.find((item) => item.title === "Cloudflare Account")!;
  return { version: 2, items: items.map((item) =>
    item.id === cloudflare.id ? { ...item, totpId: authenticator.id }
      : item.type === "recovery_codes" ? { ...item, passwordId: cloudflare.id, totpId: authenticator.id } : item) };
}
