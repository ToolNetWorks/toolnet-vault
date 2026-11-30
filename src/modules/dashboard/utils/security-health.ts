import type { ApiKeyItem, PasswordItem, RecoveryCodesItem, SshItem, VaultDataWithItems, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { expirationStatus } from "@/modules/api-keys/utils/api-key-expiration";
import { renewalDate, renewalStatus } from "@/modules/ssh/utils/ssh-renewal";
import { normalizedMonthly } from "@/modules/ssh/utils/ssh-cost";
import { recoveryStatus } from "@/modules/recovery-codes/utils/recovery-status";

export interface PasswordHealthFinding {
  id: string;
  title: string;
  reasons: string[];
}

export interface DuplicatePasswordGroup {
  itemIds: string[];
  titles: string[];
}

export interface HealthItemSummary {
  id: string;
  title: string;
  type: VaultItemType;
  status: string;
}

export interface SecurityHealth {
  weakPasswords: PasswordHealthFinding[];
  duplicatePasswords: DuplicatePasswordGroup[];
  duplicateAccountCount: number;
  unknownPasswords: string[];
  expiredApiKeys: HealthItemSummary[];
  expiringApiKeys: HealthItemSummary[];
  expiredServers: HealthItemSummary[];
  expiringServers: HealthItemSummary[];
  lowRecoveryCodes: HealthItemSummary[];
  exhaustedRecoveryCodes: HealthItemSummary[];
  danglingLinks: Array<{ id: string; title: string; linkedId: string; linkType: "password" | "totp" }>;
  monthlyCostByCurrency: Array<{ currency: string; amount: number }>;
  yearlyCostByCurrency: Array<{ currency: string; amount: number }>;
}

export function analyzeSecurityHealth(data: VaultDataWithItems, now: number): SecurityHealth {
  const passwords = data.items.filter((item): item is PasswordItem => item.type === "password");
  const apiKeys = data.items.filter((item): item is ApiKeyItem => item.type === "api_key");
  const servers = data.items.filter((item): item is SshItem => item.type === "ssh");
  const recoveryGroups = data.items.filter((item): item is RecoveryCodesItem => item.type === "recovery_codes");
  const passwordIds = new Set(passwords.map((item) => item.id));
  const totpIds = new Set(data.items.filter((item) => item.type === "totp").map((item) => item.id));
  const duplicatePasswords = findDuplicatePasswords(passwords);
  const monthly = new Map<string, number>();

  for (const server of servers) {
    const cost = normalizedMonthly(server);
    if (!cost) continue;
    monthly.set(cost.currency, (monthly.get(cost.currency) ?? 0) + cost.amount);
  }

  return {
    weakPasswords: findWeakPasswords(passwords),
    unknownPasswords: passwords.filter((item) => !item.password).map((item) => item.id),
    duplicatePasswords,
    duplicateAccountCount: duplicatePasswords.reduce((count, group) => count + group.itemIds.length, 0),
    expiredApiKeys: apiKeys.filter((item) => expirationStatus(item.expirationDate, now) === "expired").map((item) => summary(item, "expired")),
    expiringApiKeys: apiKeys.filter((item) => ["expiring-24h", "expiring-7", "expiring-30"].includes(expirationStatus(item.expirationDate, now))).map((item) => summary(item, expirationStatus(item.expirationDate, now))),
    expiredServers: servers.filter((item) => renewalStatus(renewalDate(item), now) === "expired").map((item) => summary(item, "expired")),
    expiringServers: servers.filter((item) => ["expiring-24h", "expiring-7", "expiring-30"].includes(renewalStatus(renewalDate(item), now))).map((item) => summary(item, renewalStatus(renewalDate(item), now))),
    lowRecoveryCodes: recoveryGroups.filter((item) => recoveryStatus(item.codes).level === "low").map((item) => summary(item, `Còn ${recoveryStatus(item.codes).remaining} mã`)),
    exhaustedRecoveryCodes: recoveryGroups.filter((item) => recoveryStatus(item.codes).level === "empty").map((item) => summary(item, "Đã dùng hết")),
    danglingLinks: [
      ...passwords.flatMap((item) => item.totpId && !totpIds.has(item.totpId) ? [{ id: item.id, title: item.title, linkedId: item.totpId, linkType: "totp" as const }] : []),
      ...recoveryGroups.flatMap((item) => [
        ...(item.passwordId && !passwordIds.has(item.passwordId) ? [{ id: item.id, title: item.title, linkedId: item.passwordId, linkType: "password" as const }] : []),
        ...(item.totpId && !totpIds.has(item.totpId) ? [{ id: item.id, title: item.title, linkedId: item.totpId, linkType: "totp" as const }] : []),
      ]),
    ],
    monthlyCostByCurrency: [...monthly].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => a.currency.localeCompare(b.currency)),
    yearlyCostByCurrency: [...monthly].map(([currency, amount]) => ({ currency, amount: amount * 12 })).sort((a, b) => a.currency.localeCompare(b.currency)),
  };
}

export function findDuplicatePasswords(passwords: readonly PasswordItem[]): DuplicatePasswordGroup[] {
  const byPassword = new Map<string, PasswordItem[]>();
  for (const item of passwords) {
    if (!item.password) continue;
    const group = byPassword.get(item.password);
    if (group) group.push(item);
    else byPassword.set(item.password, [item]);
  }
  return [...byPassword.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({
      itemIds: group.map((item) => item.id).sort(),
      titles: group.map((item) => item.title),
    }))
    .sort((a, b) => a.itemIds[0].localeCompare(b.itemIds[0]));
}

export function findWeakPasswords(passwords: readonly PasswordItem[]): PasswordHealthFinding[] {
  const findings: PasswordHealthFinding[] = [];
  for (const item of passwords) {
    const password = item.password;
    if (!password) continue;
    const reasons: string[] = [];
    if (password.length < 12) reasons.push("Dưới 12 ký tự");
    if (/^(.)\1+$/u.test(password)) reasons.push("Chỉ lặp lại một ký tự");
    if (/^(.{2,4})\1+$/u.test(password)) reasons.push("Lặp lại mẫu ngắn");
    if (hasSequentialRun(password)) reasons.push("Có chuỗi ký tự tuần tự dài");
    if (password.length >= 4 && (password === item.username || password === item.serviceName)) reasons.push("Trùng tên tài khoản hoặc dịch vụ");
    if (reasons.length) findings.push({ id: item.id, title: item.title, reasons });
  }
  return findings;
}

function summary(item: VaultItem, status: string): HealthItemSummary {
  return { id: item.id, title: item.type === "totp" ? item.issuer : item.title, type: item.type, status };
}

function hasSequentialRun(password: string): boolean {
  const candidate = password.toLocaleLowerCase("en-US");
  let ascending = 1;
  let descending = 1;
  for (let index = 1; index < candidate.length; index += 1) {
    const difference = candidate.charCodeAt(index) - candidate.charCodeAt(index - 1);
    ascending = difference === 1 ? ascending + 1 : 1;
    descending = difference === -1 ? descending + 1 : 1;
    if (ascending >= 6 || descending >= 6) return true;
  }
  return false;
}
