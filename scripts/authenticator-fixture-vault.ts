// Synthetic, isolated UI fixture. Never imported by an application route.
import { useCallback, useMemo, useRef, useState } from "react";
import { createVaultController } from "../src/core/vault/controller";
import type { TotpItem, VaultDataV3, VaultDataWithItems } from "../src/core/vault/schema/types";

const now = 1796083200000;
const common = { category: "Công việc", favorite: false, createdAt: now, updatedAt: now };
const names = ["GitHub", "Neon Production", "Cloudflare", "Google", "Microsoft", "GitLab", "Turso", "Vercel", "Render", "Railway", "Northflank", "Telegram", "Facebook", "Instagram", "TikTok", "Discord", "OpenAI", "Hugging Face", "AWS", "DigitalOcean", "Docker", "Dropbox", "Custom Provider — một tên dịch vụ rất dài để kiểm tra màn hình nhỏ"];
export function authenticatorFixture(count = 10): VaultDataV3 {
  const items: TotpItem[] = Array.from({ length: count }, (_, index) => ({ ...common, id: `otp-${index}`, type: "totp", issuer: names[index % names.length], account: index === 1 ? "long.account.for.production.operations@example.test" : `fixture-${index}@example.test`, secret: "JBSWY3DPEHPK3PXP", algorithm: (["SHA-1", "SHA-256", "SHA-512"] as const)[index % 3], digits: index % 3 === 1 ? 8 : 6, period: [30, 60, 45, 15][index % 4], favorite: index === 0 || index === 4 }));
  return { version: 3, projects: ["ToolNet API", "ToolNet Service Bot", "ToolNet Vault"].map((name, index) => ({ id: `project-${index}`, name, icon: "folder", pinned: false, archived: false, favorite: false, createdAt: now, updatedAt: now })), items: [...items,
    { ...common, id: "linked-password", type: "password", title: "GitHub Account", serviceName: "GitHub", username: "fixture@example.test", email: "", websiteUrl: "", password: "SYNTHETIC-FIXTURE-ONLY", project: "", tags: [], notes: "" },
    { ...common, id: "linked-recovery", type: "recovery_codes", title: "GitHub Recovery Codes", service: "GitHub", account: "fixture@example.test", codes: [], project: "", tags: [], notes: "" },
    { ...common, id: "linked-api", type: "api_key", title: "GitHub Personal Access Token", provider: "GitHub", keyName: "PAT", apiKey: "SYNTHETIC-FIXTURE-ONLY", environment: "production", project: "", tags: [] },
  ], memberships: items.flatMap((item, index) => index < 3 ? [{ itemId: item.id, projectId: "project-0" }, ...(index === 0 ? [{ itemId: item.id, projectId: "project-1" }] : [])] : []), relationships: count ? [
    { sourceId: "otp-0", targetId: "linked-password", type: "authenticates" },
    { sourceId: "linked-recovery", targetId: "otp-0", type: "recovery_for" },
    { sourceId: "otp-0", targetId: "linked-api", type: "related_to" },
  ] : [], serviceGroups: [{ id: "group-0", name: "GitHub Production", provider: "GitHub", projectIds: ["project-0", "project-1"], createdAt: now, updatedAt: now }], serviceMemberships: count ? [{ itemId: "otp-0", groupId: "group-0" }] : [] };
}

export function useVault() {
  const [data, setData] = useState<VaultDataWithItems | null>(() => authenticatorFixture(Number(new URLSearchParams(location.search).get("count") ?? 10)));
  const [revision, setRevision] = useState(1);
  const live = useRef(data);
  const generation = useRef(1);
  const canUse = useCallback(() => live.current !== null && !document.hidden, []);
  const commit = useCallback(async (next: VaultDataWithItems) => { if (!live.current) return false; live.current = next; generation.current++; setData(next); setRevision((value) => value + 1); return true; }, []);
  const read = useCallback(() => live.current, []);
  const getSessionGeneration = useCallback(() => generation.current, []);
  const controller = useMemo(() => createVaultController(() => ({ read, write: commit, canUse, isBusy: () => false, migrateToV2: async () => false })), [read, commit, canUse]);
  return { ...controller, data, revision, busy: false, error: "", mode: data ? "open" : "locked", schemaVersion: 3, v2WriteEnabled: true, v3WriteEnabled: true, smartLinkingWriteEnabled: true, canUse, commit,
    getSessionGeneration,
    lock: () => { live.current = null; generation.current++; setData(null); },
    syncStatusLabel: "Đã đồng bộ", syncStatus: "synced", lastSyncedAt: now, autoLockSeconds: 300, lockOnAppSwitch: true,
  };
}
