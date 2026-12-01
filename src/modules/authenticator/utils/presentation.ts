import type { TotpItem, VaultDataWithItems } from "@/core/vault/schema/types";
import { PROVIDER_PRESETS, providerMark } from "@/modules/api-keys/utils/providers";
import { normalizeSearchText } from "@/modules/global-search/utils/search-engine";

const aliases: Record<string, string> = { google: "Google", gmail: "Google", microsoft: "Microsoft", outlook: "Microsoft", docker: "Docker Hub", telegram: "Telegram Bot API", facebook: "Facebook Graph API", instagram: "Instagram API", tiktok: "TikTok API", discord: "Discord", dropbox: "Dropbox" };
const providersByLength = [...PROVIDER_PRESETS].sort((a, b) => b.name.length - a.name.length);
export function authenticatorProvider(issuer: string) {
  const value = issuer.trim().toLowerCase();
  const alias = Object.keys(aliases).find((key) => value === key || value.startsWith(`${key} `));
  const preset = providersByLength.find((entry) => value === entry.name.toLowerCase() || value.startsWith(`${entry.name.toLowerCase()} `));
  const label = preset?.name ?? (alias ? aliases[alias] : issuer.trim());
  return { label, mark: label === "Google" ? "G" : label === "Microsoft" ? "MS" : label === "Discord" ? "DS" : label === "Dropbox" ? "DB" : providerMark(label) };
}

export function formatOtp(code: string, digits: 6 | 8) {
  const value = code || "–".repeat(digits);
  return `${value.slice(0, digits / 2)} ${value.slice(digits / 2)}`;
}
export function otpStep(timestamp: number, period: number) { return Math.floor(timestamp / (period * 1000)); }

export interface AuthenticatorFilters { favorite?: boolean; projectId?: string; groupId?: string; provider?: string; category?: string; unassigned?: boolean }
/** Explicit metadata allowlist. Secret and generated codes never enter an index. */
export function filterAuthenticators(data: VaultDataWithItems, query: string, filters: AuthenticatorFilters = {}): TotpItem[] {
  const terms = normalizeSearchText(query).split(" ").filter(Boolean);
  const memberships = data.version === 3 ? data.memberships : [];
  const assigned = new Set(memberships.map((link) => link.itemId));
  const projects = new Set(memberships.filter((link) => link.projectId === filters.projectId).map((link) => link.itemId));
  const groups = new Set(data.version === 3 ? (data.serviceMemberships ?? []).filter((link) => link.groupId === filters.groupId).map((link) => link.itemId) : []);
  return data.items.filter((item): item is TotpItem => item.type === "totp").filter((item) => {
    if (filters.favorite && !item.favorite || filters.projectId && !projects.has(item.id) || filters.groupId && !groups.has(item.id) || filters.unassigned && assigned.has(item.id)) return false;
    if (filters.category && item.category !== filters.category || filters.provider && authenticatorProvider(item.issuer).label !== filters.provider) return false;
    const text = normalizeSearchText([item.issuer, item.account, item.title ?? "", item.category, ...(item.tags ?? [])].join(" "));
    return terms.every((term) => text.includes(term));
  }).sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.issuer.localeCompare(b.issuer) || a.id.localeCompare(b.id));
}
