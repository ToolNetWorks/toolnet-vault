import { parseBackup } from "@/core/backup/format";
import { unlockVault } from "@/core/crypto/master-key";
import { normalizeVaultData } from "@/core/vault/migrations/migrate";
import { validateVaultData, validateVaultItem } from "@/core/vault/validation/validate";
import type { VaultItem } from "@/core/vault/schema/types";

import type { RawImportItem } from "../utils/import-normalization";
import { TOOLNET_EXPORT_FORMAT } from "../utils/export-json";
import type { AdapterResult } from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Converts a full VaultItem into staging fields while keeping secret bytes exact. */
export function vaultItemToRaw(
  item: VaultItem,
  sourceType: string,
  row: number,
): RawImportItem {
  const fields: Record<string, string | string[] | boolean | number> = {
    title: item.title ?? "",
    category: item.category ?? "",
    project: item.project ?? "",
    tags: item.tags ?? [],
    favorite: item.favorite ?? false,
  };

  switch (item.type) {
    case "totp":
      Object.assign(fields, {
        issuer: item.issuer,
        account: item.account,
        secret: item.secret,
        algorithm: item.algorithm,
        digits: item.digits,
        period: item.period,
      });
      break;
    case "password":
      Object.assign(fields, {
        serviceName: item.serviceName,
        websiteUrl: item.websiteUrl,
        username: item.username,
        email: item.email,
        password: item.password,
        notes: item.notes,
      });
      break;
    case "api_key":
      Object.assign(fields, {
        provider: item.provider,
        keyName: item.keyName,
        apiKey: item.apiKey,
        accessToken: item.accessToken ?? "",
        refreshToken: item.refreshToken ?? "",
        clientId: item.clientId ?? "",
        clientSecret: item.clientSecret ?? "",
        baseUrl: item.baseUrl ?? "",
        endpoint: item.endpoint ?? "",
        environment: item.environment,
        authorizationType: item.authorizationType ?? "",
        scopes: item.scopes ?? "",
        notes: item.notes ?? "",
      });
      break;
    case "ssh":
      Object.assign(fields, {
        serverName: item.serverName,
        host: item.host,
        port: item.port,
        username: item.username,
        password: item.password,
        privateKey: item.privateKey,
        publicKey: item.publicKey,
        passphrase: item.passphrase,
        provider: item.provider,
        region: item.region,
        notes: item.notes,
      });
      break;
    case "environment":
      Object.assign(fields, {
        projectName: item.projectName,
        environment: item.environment,
        filename: item.filename,
        rawContent: item.rawContent,
        notes: item.notes,
        serviceName: item.serviceName ?? "",
        relativePath: item.relativePath ?? "",
        variables: (item.variables ?? []).map((entry) => `${entry.key}=${entry.value}`),
      });
      break;
    case "secure_note":
      Object.assign(fields, {
        content: item.content,
        format: item.format ?? "plaintext",
        pinned: item.pinned ?? false,
      });
      break;
    case "recovery_codes":
      Object.assign(fields, {
        service: item.service,
        account: item.account,
        codes: item.codes.map((entry) => entry.code),
        notes: item.notes,
        provider: item.provider ?? "",
        username: item.username ?? "",
        email: item.email ?? "",
      });
      break;
    case "custom":
      Object.assign(fields, {
        fields: item.fields.map((field) => `${field.key}:${field.value}`),
        notes: item.notes,
        description: item.description ?? "",
      });
      break;
  }

  const links: Record<string, string> = {};
  if (item.type === "password" && item.totpId) links.totpId = item.totpId;
  if (item.type === "recovery_codes") {
    if (item.passwordId) links.passwordId = item.passwordId;
    if (item.totpId) links.totpId = item.totpId;
  }

  return {
    sourceRow: row,
    sourceId: item.id,
    targetType: item.type,
    fields,
    ...(Object.keys(links).length ? { links } : {}),
  };
}

export async function parseToolNetBackup(
  text: string,
  password: string,
): Promise<AdapterResult> {
  const backup = parseBackup(text);
  const unlocked = await unlockVault(password, backup.envelope);
  validateVaultData(unlocked.data);
  const data = typeof unlocked.data === "object" && unlocked.data !== null &&
    (unlocked.data as { version?: unknown }).version === 3
    ? unlocked.data as import("@/core/vault/schema/types").VaultDataV3
    : normalizeVaultData(unlocked.data);
  validateVaultData(data);
  return {
    raw: data.items.map((item, index) => vaultItemToRaw(item, "toolnet-vault", index + 1)),
    warnings: [
      "Backup được giải mã hoàn toàn phía client bằng Master Password của chính backup.",
      "Các item nhập được mã hóa lại bằng khóa phiên Vault hiện tại; Master Password hiện tại không thay đổi.",
      ...(data.version === 3 ? ["Các liên kết Project và item không được nhập qua luồng chuyển đổi item; dùng Khôi phục Backup mã hóa để bảo toàn quan hệ."] : []),
    ],
    unsupportedFields: [],
  };
}

export function parseToolNetExportJson(value: unknown): AdapterResult {
  const document = asRecord(value);
  if (
    !document ||
    document.format !== TOOLNET_EXPORT_FORMAT ||
    document.version !== 1 ||
    !Array.isArray(document.items)
  ) {
    throw new Error("Định dạng ToolNet JSON không được hỗ trợ.");
  }

  const warnings: string[] = [];
  const raw: RawImportItem[] = [];
  document.items.forEach((entry, index) => {
    try {
      validateVaultItem(entry);
      raw.push(vaultItemToRaw(entry as VaultItem, "toolnet-json", index + 1));
    } catch {
      warnings.push(`Item ${index + 1} không hợp lệ đã bị bỏ qua.`);
    }
  });

  warnings.push(
    "Custom JSON không bảo toàn trạng thái đã dùng của Recovery Codes hay metadata nâng cao của Custom Field; dùng Encrypted Backup để giữ nguyên.",
  );
  return { raw, warnings, unsupportedFields: [] };
}
