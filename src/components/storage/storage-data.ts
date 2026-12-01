import type {
  ItemEnvironment,
  Project,
  ServiceGroup,
  VaultDataWithItems,
  VaultItem,
  VaultItemType,
} from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { normalizeSearchText } from "@/modules/global-search/utils/search-engine";
import { parseEnv } from "@/modules/environment/utils/env-parser";
import { renewalDate } from "@/modules/ssh/utils/ssh-renewal";
import { CUSTOM_TEMPLATES } from "@/modules/custom-items/utils/custom-item";
import { authenticatorProvider } from "@/modules/authenticator/utils/presentation";
import { providerMark } from "@/modules/api-keys/utils/providers";

export const STORAGE_TYPES = [
  "password",
  "api_key",
  "ssh",
  "environment",
  "secure_note",
  "recovery_codes",
  "custom",
] as const;

export type StorageType = (typeof STORAGE_TYPES)[number];
export type StorageView = "home" | "all" | "favorites" | "unassigned" | "recent" | StorageType;
export type StorageSort =
  | "name-asc"
  | "name-desc"
  | "updated-desc"
  | "created-desc"
  | "provider-asc"
  | "expiry-asc";
export type StorageExpiryStatus = "none" | "valid" | "expiring" | "expired";

export interface StorageCategory {
  type: StorageType;
  label: string;
  description: string;
}

export const STORAGE_CATEGORIES: readonly StorageCategory[] = [
  { type: "password", label: "Tài khoản & mật khẩu", description: "Đăng nhập website và ứng dụng" },
  { type: "api_key", label: "API Keys & Tokens", description: "Khóa API, token và môi trường" },
  { type: "ssh", label: "VPS & SSH", description: "Máy chủ, VPS và khóa SSH" },
  { type: "environment", label: "Environment Variables", description: "Tệp .env và biến môi trường" },
  { type: "secure_note", label: "Ghi chú bảo mật", description: "Ghi chú riêng tư được mã hóa" },
  { type: "recovery_codes", label: "Recovery Codes", description: "Mã khôi phục tài khoản" },
  { type: "custom", label: "Mục tùy chỉnh", description: "Trường dữ liệu tùy chỉnh" },
];

export const STORAGE_ADD_TYPES: readonly {
  type: VaultItemType;
  label: string;
  description: string;
}[] = [
  { type: "password", label: "Tài khoản & mật khẩu", description: "Đăng nhập website và ứng dụng" },
  { type: "totp", label: "2FA Authenticator", description: "Mã xác thực hai lớp và tài khoản OTP" },
  { type: "api_key", label: "API Keys & Tokens", description: "Khóa API, token và môi trường" },
  { type: "ssh", label: "VPS & SSH", description: "Máy chủ, VPS và khóa SSH" },
  { type: "environment", label: "Environment Variables", description: "Tệp .env và biến môi trường" },
  { type: "secure_note", label: "Ghi chú bảo mật", description: "Ghi chú riêng tư được mã hóa" },
  { type: "recovery_codes", label: "Recovery Codes", description: "Mã khôi phục tài khoản" },
  { type: "custom", label: "Mục tùy chỉnh", description: "Trường dữ liệu tùy chỉnh" },
];

export const STORAGE_SORT_OPTIONS: readonly { value: StorageSort; label: string }[] = [
  { value: "updated-desc", label: "Cập nhật gần nhất" },
  { value: "created-desc", label: "Mới tạo gần nhất" },
  { value: "name-asc", label: "Tên A–Z" },
  { value: "name-desc", label: "Tên Z–A" },
  { value: "provider-asc", label: "Nhà cung cấp A–Z" },
  { value: "expiry-asc", label: "Hết hạn sớm nhất" },
];

export const DEFAULT_STORAGE_FILTERS: StorageFilters = {
  type: "all",
  provider: "",
  projectId: "",
  serviceGroupId: "",
  environment: "",
  category: "",
  favorite: false,
  shared: false,
  unassigned: false,
  expiring: false,
  expired: false,
};

export interface StorageFilters {
  type: VaultItemType | "all";
  provider: string;
  projectId: string;
  serviceGroupId: string;
  environment: string;
  category: string;
  favorite: boolean;
  shared: boolean;
  unassigned: boolean;
  expiring: boolean;
  expired: boolean;
}

export interface StorageRow {
  id: string;
  item: VaultItem;
  type: StorageType;
  title: string;
  service: string;
  provider: string;
  mark: string;
  projects: Project[];
  groups: ServiceGroup[];
  sharedLabel: string;
  environment: ItemEnvironment | "";
  category: string;
  metadata: string;
  searchText: string;
  favorite: boolean;
  pinned: boolean;
  has2fa: boolean;
  recoveryStatus: "low" | "exhausted" | null;
  expiryStatus: StorageExpiryStatus;
  expiryTimestamp: number | null;
  expiryKind: "expiration" | "renewal" | "none";
  expiryLabel: string;
}

const ENVIRONMENT_LABELS: Record<ItemEnvironment, string> = {
  development: "Development",
  testing: "Testing",
  staging: "Staging",
  production: "Production",
  personal: "Personal",
  custom: "Tùy chỉnh",
};

const DAY = 24 * 60 * 60 * 1000;
const dateFormatter = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

export function isStorageType(type: VaultItemType): type is StorageType {
  return (STORAGE_TYPES as readonly VaultItemType[]).includes(type);
}

export function environmentLabel(environment: ItemEnvironment | ""): string {
  return environment ? ENVIRONMENT_LABELS[environment] : "";
}

export function parseDateValue(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const trimmed = value.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  const parsed = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])).getTime()
    : Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatDateValue(value: string): string {
  const parsed = parseDateValue(value);
  if (parsed === null) return "";
  return dateFormatter.format(parsed);
}

export function expiryStatusAt(value: string | undefined, now: number): StorageExpiryStatus {
  const parsed = parseDateValue(value);
  if (parsed === null) return "none";
  if (parsed < now) return "expired";
  if (parsed <= now + 30 * DAY) return "expiring";
  return "valid";
}

export function buildStorageRows(data: VaultDataWithItems, now: number): StorageRow[] {
  const projectById = new Map<string, Project>(
    data.version === 3 ? data.projects.map((project) => [project.id, project]) : [],
  );
  const groupById = new Map<string, ServiceGroup>(
    data.version === 3 ? (data.serviceGroups ?? []).map((group) => [group.id, group]) : [],
  );
  const projectsByItem = new Map<string, Project[]>();
  const groupsByItem = new Map<string, ServiceGroup[]>();
  if (data.version === 3) {
    for (const membership of data.memberships) {
      const project = projectById.get(membership.projectId);
      if (!project) continue;
      const values = projectsByItem.get(membership.itemId) ?? [];
      values.push(project);
      projectsByItem.set(membership.itemId, values);
    }
    for (const membership of data.serviceMemberships ?? []) {
      const group = groupById.get(membership.groupId);
      if (!group) continue;
      const values = groupsByItem.get(membership.itemId) ?? [];
      values.push(group);
      groupsByItem.set(membership.itemId, values);
    }
  }
  const passwordsWith2fa = new Set<string>();
  if (data.version === 3) {
    for (const relationship of data.relationships) {
      if (relationship.type === "authenticates") passwordsWith2fa.add(relationship.targetId);
    }
  } else {
    for (const item of data.items) {
      if (item.type === "password" && item.totpId) passwordsWith2fa.add(item.id);
    }
  }

  return data.items
    .filter((item): item is VaultItem & { type: StorageType } => isStorageType(item.type))
    .map((item) => {
      const projects = (projectsByItem.get(item.id) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "vi"));
      const groups = (groupsByItem.get(item.id) ?? []).slice().sort((a, b) => a.name.localeCompare(b.name, "vi"));
      const projectNames = projects.map((project) => project.name);
      const groupNames = groups.map((group) => `${group.provider} ${group.name}`.trim());
      const service = serviceLabel(item);
      const provider = providerLabel(item);
      const environment = "environment" in item ? item.environment : "";
      const category = item.category.trim();
      const projectLabel = projects.length > 1
        ? ""
        : projects[0]?.name ?? (item.type === "password" ? "Chưa thuộc project" : "");
      const expiry = expiryForItem(item, now);
      const searchText = normalizeSearchText([
        itemTitle(item),
        item.category,
        STORAGE_CATEGORIES.find((category) => category.type === item.type)?.label ?? "",
        ...(item.tags ?? []),
        ...projectNames,
        ...groupNames,
        ...searchableMetadata(item),
      ].join(" "));

      return {
        id: item.id,
        item,
        type: item.type,
        title: itemTitle(item),
        service,
        provider,
        mark: providerMark(authenticatorProvider(provider || service).label),
        projects,
        groups,
        sharedLabel: projects.length > 1 ? `Chia sẻ · ${projects.length} projects` : "",
        environment,
        category,
        metadata: [rowMetadata(item, now), projectLabel].filter(Boolean).join(" · "),
        searchText,
        favorite: item.favorite,
        pinned: item.type === "secure_note" && Boolean(item.pinned),
        has2fa: item.type === "password" && passwordsWith2fa.has(item.id),
        recoveryStatus: item.type === "recovery_codes"
          ? item.codes.filter((code) => !code.used).length === 0
            ? "exhausted"
            : item.codes.filter((code) => !code.used).length <= 3
              ? "low"
              : null
          : null,
        expiryStatus: expiry.status,
        expiryTimestamp: expiry.timestamp,
        expiryKind: expiry.kind,
        expiryLabel: expiryText(
          item.type === "api_key" ? item.expirationDate : item.type === "ssh" ? renewalDate(item) : undefined,
          now,
          item.type === "ssh" ? "renewal" : "expiration",
        ),
      };
    });
}

function providerLabel(item: VaultItem): string {
  switch (item.type) {
    case "password": return item.serviceName.trim();
    case "api_key": case "ssh": return item.provider.trim();
    case "environment": return (item.serviceName ?? "").trim();
    case "recovery_codes": return (item.provider ?? "").trim() || item.service.trim();
    default: return "";
  }
}

function serviceLabel(item: VaultItem): string {
  switch (item.type) {
    case "password": return item.serviceName.trim() || "Tài khoản";
    case "api_key": return item.provider.trim() || "API Key";
    case "ssh": return item.provider.trim() || item.serverName.trim() || "VPS";
    case "environment": return (item.serviceName ?? "").trim() || item.projectName.trim() || item.filename;
    case "secure_note": return item.category.trim() || "Ghi chú bảo mật";
    case "recovery_codes": return (item.provider ?? "").trim() || item.service.trim() || "Recovery Codes";
    case "custom": return templateLabel(item.templateId) || item.category.trim() || "Mục tùy chỉnh";
    default: return "Khác";
  }
}

function templateLabel(templateId: string | undefined): string {
  return CUSTOM_TEMPLATES.find((template) => template.id === templateId)?.label ?? "";
}

function rowMetadata(item: VaultItem, now: number): string {
  switch (item.type) {
    case "password":
      return item.username.trim() || item.email.trim() || "Không có tên đăng nhập";
    case "api_key": {
      const expiry = expiryStatusAt(item.expirationDate, now) === "valid" ? expiryText(item.expirationDate, now, "expiration") : "";
      return [environmentLabel(item.environment), expiry].filter(Boolean).join(" · ");
    }
    case "ssh": {
      const os = [item.operatingSystem, item.osVersion].filter(Boolean).join(" ");
      const renewal = expiryStatusAt(renewalDate(item), now) === "valid" ? expiryText(renewalDate(item), now, "renewal") : "";
      return [os, item.region.trim(), item.hostname?.trim() || item.host.trim(), renewal].filter(Boolean).join(" · ");
    }
    case "environment": {
      const variables = parseEnv(item.rawContent).variables.filter((variable) => variable.keyValid).length;
      return [
        item.serviceName?.trim() || "",
        item.filename.trim(),
        environmentLabel(item.environment),
        `${variables} biến`,
      ].filter((value, index, values) => value && values.indexOf(value) === index).join(" · ");
    }
    case "secure_note":
      return `Cập nhật ${dateFormatter.format(item.updatedAt)}`;
    case "recovery_codes": {
      const unused = item.codes.filter((code) => !code.used).length;
      return `${unused} mã còn lại`;
    }
    case "custom": {
      const template = templateLabel(item.templateId);
      return [template, `${item.fields.length} trường`].filter(Boolean).join(" · ");
    }
    default:
      return "";
  }
}

function expiryForItem(item: VaultItem, now: number): {
  status: StorageExpiryStatus;
  timestamp: number | null;
  kind: "expiration" | "renewal" | "none";
} {
  if (item.type === "api_key") {
    return {
      status: expiryStatusAt(item.expirationDate, now),
      timestamp: parseDateValue(item.expirationDate),
      kind: "expiration",
    };
  }
  if (item.type === "ssh") {
    const value = renewalDate(item);
    return {
      status: expiryStatusAt(value, now),
      timestamp: parseDateValue(value),
      kind: "renewal",
    };
  }
  return { status: "none", timestamp: null, kind: "none" };
}

function expiryText(value: string | undefined, now: number, kind: "expiration" | "renewal"): string {
  const status = expiryStatusAt(value, now);
  if (status === "none" || !value) return "";
  const date = formatDateValue(value);
  if (status === "expired") return `Đã hết hạn ${date}`;
  if (status === "expiring") {
    return kind === "renewal" ? `Sắp gia hạn ${date}` : `Sắp hết hạn ${date}`;
  }
  return kind === "renewal" ? `Gia hạn ${date}` : `Hết hạn ${date}`;
}

function searchableMetadata(item: VaultItem): string[] {
  switch (item.type) {
    case "password": return [item.serviceName, item.username, item.email];
    case "api_key": return [item.provider, environmentLabel(item.environment)];
    case "ssh": return [item.provider, item.hostname ?? item.host, item.username];
    case "environment": return [item.serviceName ?? "", item.projectName, environmentLabel(item.environment)];
    case "recovery_codes": return [item.provider ?? "", item.service, item.account, item.username ?? "", item.email ?? ""];
    case "secure_note": return [];
    case "custom": return [];
    default: return [];
  }
}

export function storageViewRows(rows: readonly StorageRow[], view: StorageView, recentIds: readonly string[]): StorageRow[] {
  if (view === "favorites") return rows.filter((row) => row.favorite);
  if (view === "unassigned") return rows.filter((row) => row.projects.length === 0);
  if (view === "recent") {
    const byId = new Map(rows.map((row) => [row.id, row]));
    const seen = new Set<string>();
    return recentIds.flatMap((id) => {
      if (seen.has(id)) return [];
      seen.add(id);
      const row = byId.get(id);
      return row ? [row] : [];
    });
  }
  if (view !== "home" && view !== "all") return rows.filter((row) => row.type === view);
  return [...rows];
}

export function searchStorageRows(rows: readonly StorageRow[], query: string): StorageRow[] {
  const terms = normalizeSearchText(query).split(" ").filter(Boolean);
  if (!terms.length) return [...rows];
  return rows.filter((row) => terms.every((term) => row.searchText.includes(term)));
}

export function filterStorageRows(rows: readonly StorageRow[], filters: StorageFilters): StorageRow[] {
  const provider = normalizeSearchText(filters.provider);
  const category = normalizeSearchText(filters.category);
  return rows.filter((row) => {
    if (filters.type !== "all" && row.type !== filters.type) return false;
    if (provider && normalizeSearchText(row.provider) !== provider) return false;
    if (filters.projectId && !row.projects.some((project) => project.id === filters.projectId)) return false;
    if (filters.serviceGroupId && !row.groups.some((group) => group.id === filters.serviceGroupId)) return false;
    if (filters.environment && row.environment !== filters.environment) return false;
    if (category && normalizeSearchText(row.category) !== category) return false;
    if (filters.favorite && !row.favorite) return false;
    if (filters.shared && row.projects.length < 2) return false;
    if (filters.unassigned && row.projects.length > 0) return false;
    if (filters.expiring && row.expiryStatus !== "expiring") return false;
    if (filters.expired && row.expiryStatus !== "expired") return false;
    return true;
  });
}

export function activeFilterCount(filters: StorageFilters): number {
  return Number(filters.type !== "all") +
    Number(Boolean(filters.provider)) +
    Number(Boolean(filters.projectId)) +
    Number(Boolean(filters.serviceGroupId)) +
    Number(Boolean(filters.environment)) +
    Number(Boolean(filters.category)) +
    Number(filters.favorite) +
    Number(filters.shared) +
    Number(filters.unassigned) +
    Number(filters.expiring) +
    Number(filters.expired);
}

export function countStorageByType(rows: readonly StorageRow[]): Record<StorageType, number> {
  const counts = Object.fromEntries(STORAGE_TYPES.map((type) => [type, 0])) as Record<StorageType, number>;
  for (const row of rows) counts[row.type] += 1;
  return counts;
}

export function defaultSortFor(view: StorageView): StorageSort {
  if (view === "password" || view === "recovery_codes") return "name-asc";
  if (view === "api_key" || view === "ssh") return "expiry-asc";
  return "updated-desc";
}

export function sortStorageRows(rows: readonly StorageRow[], sort: StorageSort): StorageRow[] {
  const sorted = [...rows];
  const name = (row: StorageRow) => normalizeSearchText(row.title);
  const provider = (row: StorageRow) => normalizeSearchText(row.provider || row.service);
  const expiry = (row: StorageRow) => row.expiryTimestamp ?? Number.MAX_SAFE_INTEGER;
  sorted.sort((a, b) => {
    if (sort === "name-asc") return name(a).localeCompare(name(b), "vi") || a.id.localeCompare(b.id);
    if (sort === "name-desc") return name(b).localeCompare(name(a), "vi") || a.id.localeCompare(b.id);
    if (sort === "created-desc") return b.item.createdAt - a.item.createdAt || a.id.localeCompare(b.id);
    if (sort === "provider-asc") return provider(a).localeCompare(provider(b), "vi") || name(a).localeCompare(name(b), "vi") || a.id.localeCompare(b.id);
    if (sort === "expiry-asc") return expiry(a) - expiry(b) || name(a).localeCompare(name(b), "vi") || a.id.localeCompare(b.id);
    return b.item.updatedAt - a.item.updatedAt || a.id.localeCompare(b.id);
  });
  return sorted;
}

export function copyFieldForItem(item: VaultItem): { value: string; label: string } | null {
  let value = "";
  let label = "";
  switch (item.type) {
    case "password": value = item.password; label = "mật khẩu"; break;
    case "api_key": value = item.apiKey; label = "API key"; break;
    case "ssh":
      value = item.privateKey || item.password;
      label = item.privateKey ? "private key" : "mật khẩu";
      break;
    case "environment": value = item.rawContent; label = "nội dung ENV"; break;
    case "secure_note": value = item.content; label = "nội dung ghi chú"; break;
    case "recovery_codes":
      value = item.codes.filter((code) => !code.used).map((code) => code.code).join("\n");
      label = "mã chưa dùng";
      break;
    case "custom": {
      const field = item.fields.find((entry) => entry.sensitive || entry.type === "secret" || entry.type === "password") ?? item.fields.find((entry) => entry.value);
      value = field?.value ?? "";
      label = field ? (field.label || field.key) : "giá trị";
      break;
    }
    default:
      return null;
  }
  return value ? { value, label } : null;
}

export function findFiltersForView(view: StorageView): StorageFilters {
  if (view !== "home" && view !== "all" && view !== "favorites" && view !== "unassigned" && view !== "recent") {
    return { ...DEFAULT_STORAGE_FILTERS, type: view };
  }
  return { ...DEFAULT_STORAGE_FILTERS };
}
