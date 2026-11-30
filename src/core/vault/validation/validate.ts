import {
  decodeBase32,
} from "@/modules/authenticator/base32";

import type {
  AuthenticatorAccount,
} from "@/modules/authenticator/types";

import {
  MAX_CUSTOM_FIELDS,
  MAX_DATE_BYTES,
  MAX_ENV_FILE_BYTES,
  MAX_ENV_VALUE_BYTES,
  MAX_ENV_VARIABLES,
  MAX_FOREIGN_ID_BYTES,
  MAX_ID_BYTES,
  MAX_ITEM_BYTES,
  MAX_ITEMS,
  MAX_KEY_BYTES,
  MAX_NOTES_BYTES,
  MAX_PORT,
  MAX_RECOVERY_CODES,
  MAX_RECOVERY_CODE_BYTES,
  MAX_SECRET_BYTES,
  MAX_SCOPES_BYTES,
  MAX_SSH_KEY_BYTES,
  MAX_TOKEN_BYTES,
  MAX_SHORT_TEXT_BYTES,
  MAX_TAG_BYTES,
  MAX_TAGS,
  MAX_TITLE_BYTES,
  MAX_URL_BYTES,
  MAX_VAULT_PLAINTEXT_BYTES,
  MAX_CONTENT_BYTES,
  MAX_PROJECTS,
} from "../schema/limits";

import {
  validateProject,
  validateProjectMemberships,
} from "../projects/validation";

import {
  validateItemRelationships,
} from "../relationships/validation";
import { validateServiceGroups } from "../services/validation";

import {
  assertSupportedSchemaVersion,
} from "../schema/version";

import type {
  ApiKeyAuthorizationType,
  ApiKeyItem,
  CustomFieldType,
  CustomItem,
  EnvironmentItem,
  ItemEnvironment,
  PasswordItem,
  RecoveryCodesItem,
  SecureNoteItem,
  SshArchitecture,
  SshAuthMethod,
  SshBillingCycle,
  SshItem,
  TotpItem,
  VaultDataV1,
  VaultDataV2,
  VaultDataV3,
  VaultItem,
  Project,
} from "../schema/types";

const encoder = new TextEncoder();

function byteLength(value: string): number {
  return encoder.encode(value).byteLength;
}

export function utf8Bytes(value: string): number {
  return byteLength(value);
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function requireRecord(
  value: unknown,
): asserts value is Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error("Mục Vault không hợp lệ.");
  }
}

function isText(
  value: unknown,
  max: number,
  required = false,
): value is string {
  return (
    typeof value === "string" &&
    byteLength(value) <= max &&
    (!required || value.trim().length > 0)
  );
}

function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" ||
        parsed.protocol === "https:") &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

function isTimestamp(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isStringArray(
  value: unknown,
  maxItems: number,
  maxBytes: number,
): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= maxItems &&
    value.every((entry) =>
      isText(entry, maxBytes, true),
    )
  );
}

function validateMetadata(
  value: Record<string, unknown>,
): void {
  if (
    !isText(value.title, MAX_TITLE_BYTES, true) ||
    !isText(value.category, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.project, MAX_SHORT_TEXT_BYTES) ||
    !isStringArray(value.tags, MAX_TAGS, MAX_TAG_BYTES) ||
    typeof value.favorite !== "boolean" ||
    !isTimestamp(value.createdAt) ||
    !isTimestamp(value.updatedAt)
  ) {
    throw new Error("Thông tin mục Vault không hợp lệ.");
  }
}

function validateOptionalMetadata(
  value: unknown,
): void {
  if (!isRecord(value)) {
    throw new Error("Mục Vault không hợp lệ.");
  }

  if (value.title !== undefined) {
    if (!isText(value.title, MAX_TITLE_BYTES, true)) {
      throw new Error("Tiêu đề không hợp lệ.");
    }
  }
  if (value.project !== undefined) {
    if (!isText(value.project, MAX_SHORT_TEXT_BYTES)) {
      throw new Error("Dự án không hợp lệ.");
    }
  }
  if (value.tags !== undefined) {
    if (
      !isStringArray(value.tags, MAX_TAGS, MAX_TAG_BYTES)
    ) {
      throw new Error("Thẻ không hợp lệ.");
    }
  }
}

function validateEnvironment(
  value: unknown,
): asserts value is ItemEnvironment {
  if (
    value !== "development" &&
    value !== "testing" &&
    value !== "staging" &&
    value !== "production" &&
    value !== "personal" &&
    value !== "custom"
  ) {
    throw new Error("Môi trường không hợp lệ.");
  }
}

function validateAuthorizationType(
  value: unknown,
): asserts value is ApiKeyAuthorizationType {
  if (
    value !== "bearer" &&
    value !== "basic" &&
    value !== "header" &&
    value !== "query" &&
    value !== "none" &&
    value !== "custom"
  ) {
    throw new Error(
      "Kiểu xác thực không hợp lệ.",
    );
  }
}

function isDateText(value: string): boolean {
  if (
    !/^\d{4}-\d{2}-\d{2}(?:[T ].*)?$/.test(value)
  ) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

function isOptionalText(
  value: Record<string, unknown>,
  field: string,
  max: number,
  check?: (text: string) => boolean,
): boolean {
  const current = value[field];
  if (current === undefined || current === "") {
    return true;
  }
  return (
    isText(current, max) &&
    (!check || check(current))
  );
}

function validateItemBytes(value: unknown): void {
  if (
    byteLength(JSON.stringify(value)) > MAX_ITEM_BYTES
  ) {
    throw new Error("Mục Vault vượt giới hạn kích thước.");
  }
}

export function validateAccount(
  value: unknown,
): asserts value is AuthenticatorAccount {
  if (!isRecord(value)) {
    throw new Error("Invalid account");
  }

  if (
    value.type !== "totp" ||
    !isText(value.id, MAX_ID_BYTES, true) ||
    !isText(value.issuer, MAX_SHORT_TEXT_BYTES, true) ||
    !isText(value.account, MAX_SHORT_TEXT_BYTES, true) ||
    !isText(value.category, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.secret, MAX_KEY_BYTES, true) ||
    typeof value.favorite !== "boolean"
  ) {
    throw new Error("Thông tin tài khoản không hợp lệ.");
  }

  if (
    value.algorithm !== "SHA-1" &&
    value.algorithm !== "SHA-256" &&
    value.algorithm !== "SHA-512"
  ) {
    throw new Error("Thuật toán OTP không hợp lệ.");
  }

  if (value.digits !== 6 && value.digits !== 8) {
    throw new Error("Số chữ số OTP không hợp lệ.");
  }

  if (
    typeof value.period !== "number" ||
    !Number.isInteger(value.period) ||
    value.period < 1 ||
    value.period > 300
  ) {
    throw new Error("Chu kỳ OTP không hợp lệ.");
  }

  for (const timestamp of [
    value.createdAt,
    value.updatedAt,
  ]) {
    if (!isTimestamp(timestamp)) {
      throw new Error("Invalid timestamp");
    }
  }

  const bytes = decodeBase32(value.secret);
  bytes.fill(0);
}

function validateTotpItem(
  value: unknown,
): asserts value is TotpItem {
  validateAccount(value);
  validateOptionalMetadata(value);
}

function validatePasswordItem(
  value: unknown,
): asserts value is PasswordItem {
  requireRecord(value);
  validateMetadata(value);
  if (
    !isText(value.serviceName, MAX_TITLE_BYTES, true) ||
    !isText(value.websiteUrl, MAX_URL_BYTES) ||
    !isText(value.username, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.email, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.password, MAX_SECRET_BYTES, true) ||
    !isText(value.notes, MAX_NOTES_BYTES)
  ) {
    throw new Error("Thông tin mật khẩu không hợp lệ.");
  }

  if (
    typeof value.websiteUrl === "string" &&
    value.websiteUrl.length > 0 &&
    !isSafeHttpUrl(value.websiteUrl)
  ) {
    throw new Error("Website không hợp lệ.");
  }

  if (
    value.totpId !== undefined &&
    !isText(value.totpId, MAX_FOREIGN_ID_BYTES, true)
  ) {
    throw new Error("Liên kết TOTP không hợp lệ.");
  }
}

function validateApiKeyItem(
  value: unknown,
): asserts value is ApiKeyItem {
  requireRecord(value);
  validateMetadata(value);
  validateEnvironment(value.environment);

  if (
    !isText(value.provider, MAX_SHORT_TEXT_BYTES, true) ||
    !isText(value.keyName, MAX_TITLE_BYTES, true) ||
    !isText(value.apiKey, MAX_TOKEN_BYTES, true)
  ) {
    throw new Error("Thông tin API key không hợp lệ.");
  }

  const optionalTexts: readonly [string, number][] = [
    ["accessToken", MAX_TOKEN_BYTES],
    ["refreshToken", MAX_TOKEN_BYTES],
    ["clientId", MAX_SECRET_BYTES],
    ["clientSecret", MAX_TOKEN_BYTES],
    ["organizationId", MAX_SHORT_TEXT_BYTES],
    ["accountId", MAX_SHORT_TEXT_BYTES],
    ["baseUrl", MAX_URL_BYTES],
    ["endpoint", MAX_URL_BYTES],
    ["scopes", MAX_SCOPES_BYTES],
    ["issuedAt", MAX_DATE_BYTES],
    ["expirationDate", MAX_DATE_BYTES],
    ["notes", MAX_NOTES_BYTES],
  ];

  for (const [field, max] of optionalTexts) {
    if (
      value[field] !== undefined &&
      !isText(value[field], max)
    ) {
      throw new Error(
        `Trường ${field} không hợp lệ.`,
      );
    }
  }

  if (value.authorizationType !== undefined) {
    validateAuthorizationType(
      value.authorizationType,
    );
  }

  for (const field of ["baseUrl", "endpoint"]) {
    const candidate = value[field];
    if (
      typeof candidate === "string" &&
      candidate.length > 0 &&
      !isSafeHttpUrl(candidate)
    ) {
      throw new Error("URL kết nối không hợp lệ.");
    }
  }

  for (const field of ["issuedAt", "expirationDate"]) {
    const candidate = value[field];
    if (
      typeof candidate === "string" &&
      candidate.length > 0 &&
      !isDateText(candidate)
    ) {
      throw new Error("Ngày không hợp lệ.");
    }
  }

  if (
    value.manuallyManaged !== undefined &&
    typeof value.manuallyManaged !== "boolean"
  ) {
    throw new Error(
      "Trạng thái quản lý không hợp lệ.",
    );
  }
}

function validateSshItem(
  value: unknown,
): asserts value is SshItem {
  requireRecord(value);
  validateMetadata(value);
  if (
    !isText(value.serverName, MAX_TITLE_BYTES, true) ||
    !isText(value.host, MAX_URL_BYTES, true) ||
    !isText(value.username, MAX_SHORT_TEXT_BYTES, true) ||
    !isText(value.password, MAX_SECRET_BYTES) ||
    !isText(value.privateKey, MAX_SSH_KEY_BYTES) ||
    !isText(value.publicKey, MAX_SSH_KEY_BYTES) ||
    !isText(value.passphrase, MAX_SECRET_BYTES) ||
    !isText(value.provider, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.region, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.notes, MAX_NOTES_BYTES) ||
    typeof value.port !== "number" ||
    !Number.isInteger(value.port) ||
    value.port < 1 ||
    value.port > MAX_PORT
  ) {
    throw new Error("Thông tin SSH không hợp lệ.");
  }

  const shortFields = [
    "hostname",
    "ipv4",
    "ipv6",
    "datacenter",
    "operatingSystem",
    "osVersion",
    "serverId",
    "keyLabel",
    "knownHostFingerprint",
    "cpu",
    "ram",
    "storage",
    "bandwidth",
    "trafficLimit",
    "instanceType",
    "currency",
    "serverStatus",
  ];

  for (const field of shortFields) {
    if (
      !isOptionalText(
        value,
        field,
        MAX_SHORT_TEXT_BYTES,
      )
    ) {
      throw new Error(
        `Thông tin SSH không hợp lệ: ${field}.`,
      );
    }
  }

  if (
    !isOptionalText(
      value,
      "dashboardUrl",
      MAX_URL_BYTES,
      isSafeHttpUrl,
    )
  ) {
    throw new Error(
      "Dashboard URL không hợp lệ.",
    );
  }

  for (const field of [
    "registeredAt",
    "expiresAt",
    "nextRenewalAt",
  ]) {
    if (
      !isOptionalText(
        value,
        field,
        MAX_DATE_BYTES,
        isDateText,
      )
    ) {
      throw new Error("Ngày SSH không hợp lệ.");
    }
  }

  if (
    !isOptionalText(
      value,
      "billingNotes",
      MAX_NOTES_BYTES,
    )
  ) {
    throw new Error(
      "Ghi chú thanh toán không hợp lệ.",
    );
  }

  const authMethods: readonly SshAuthMethod[] = [
    "password",
    "ssh_key",
    "both",
  ];
  if (
    value.authMethod !== undefined &&
    !authMethods.includes(
      value.authMethod as SshAuthMethod,
    )
  ) {
    throw new Error(
      "Phương thức xác thực không hợp lệ.",
    );
  }

  const architectures: readonly SshArchitecture[] = [
    "x86_64",
    "arm64",
  ];
  if (
    value.architecture !== undefined &&
    !architectures.includes(
      value.architecture as SshArchitecture,
    )
  ) {
    throw new Error("Kiến trúc không hợp lệ.");
  }

  const billingCycles: readonly SshBillingCycle[] = [
    "monthly",
    "quarterly",
    "yearly",
    "custom",
  ];
  if (
    value.billingCycle !== undefined &&
    !billingCycles.includes(
      value.billingCycle as SshBillingCycle,
    )
  ) {
    throw new Error(
      "Chu kỳ thanh toán không hợp lệ.",
    );
  }

  if (
    value.price !== undefined &&
    (typeof value.price !== "number" ||
      !Number.isFinite(value.price) ||
      value.price < 0)
  ) {
    throw new Error("Giá thuê không hợp lệ.");
  }

  if (
    value.autoRenew !== undefined &&
    typeof value.autoRenew !== "boolean"
  ) {
    throw new Error(
      "Trạng thái gia hạn tự động không hợp lệ.",
    );
  }
}

function validateEnvironmentItem(
  value: unknown,
): asserts value is EnvironmentItem {
  requireRecord(value);
  validateMetadata(value);
  validateEnvironment(value.environment);
  if (
    !isText(value.projectName, MAX_TITLE_BYTES, true) ||
    !isText(value.filename, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.rawContent, MAX_ENV_FILE_BYTES) ||
    !isText(value.notes, MAX_NOTES_BYTES) ||
    !isOptionalText(
      value,
      "serviceName",
      MAX_SHORT_TEXT_BYTES,
    ) ||
    !isOptionalText(
      value,
      "relativePath",
      MAX_URL_BYTES,
    )
  ) {
    throw new Error(
      "Thông tin biến môi trường không hợp lệ.",
    );
  }

  if (
    (typeof value.filename === "string" &&
      (value.filename.startsWith("/") ||
        value.filename.includes("..") ||
        /[\u0000-\u001F\u007F-\u009F\\:]/.test(
          value.filename,
        ))) ||
    (typeof value.relativePath === "string" &&
      (value.relativePath.startsWith("/") ||
        value.relativePath.split("/").some(
          (part) => part === "..",
        ) ||
        /[\u0000-\u001F\u007F-\u009F\\:]/.test(
          value.relativePath,
        )))
  ) {
    throw new Error(
      "Đường dẫn file ENV không hợp lệ.",
    );
  }

  if (value.variables === undefined) {
    return;
  }

  if (
    !Array.isArray(value.variables) ||
    value.variables.length > MAX_ENV_VARIABLES
  ) {
    throw new Error(
      "Thông tin biến môi trường không hợp lệ.",
    );
  }

  for (const entry of value.variables) {
    if (
      !isRecord(entry) ||
      !isText(entry.key, MAX_SHORT_TEXT_BYTES, true) ||
      !isText(entry.value, MAX_ENV_VALUE_BYTES)
    ) {
      throw new Error(
        "Biến môi trường không hợp lệ.",
      );
    }
  }
}

function validateSecureNoteItem(
  value: unknown,
): asserts value is SecureNoteItem {
  requireRecord(value);
  validateMetadata(value);
  if (!isText(value.id, MAX_ID_BYTES, true)) {
    throw new Error("ID ghi chú không hợp lệ.");
  }
  if (!isText(value.content, MAX_CONTENT_BYTES)) {
    throw new Error("Nội dung ghi chú phải là văn bản, tối đa 64 KiB UTF-8.");
  }
  if (value.format !== undefined && value.format !== "plaintext" && value.format !== "markdown") {
    throw new Error("Định dạng ghi chú không hợp lệ.");
  }
  if (value.pinned !== undefined && typeof value.pinned !== "boolean") {
    throw new Error("Trạng thái ghim không hợp lệ.");
  }
}

function validateRecoveryCodesItem(
  value: unknown,
): asserts value is RecoveryCodesItem {
  requireRecord(value);
  validateMetadata(value);
  if (!isText(value.id, MAX_ID_BYTES, true)) {
    throw new Error("ID nhóm mã khôi phục không hợp lệ.");
  }
  if (
    !isText(value.service, MAX_TITLE_BYTES, true) ||
    !isText(value.account, MAX_SHORT_TEXT_BYTES) ||
    !isText(value.notes, MAX_NOTES_BYTES) ||
    !Array.isArray(value.codes) ||
    value.codes.length > MAX_RECOVERY_CODES
  ) {
    throw new Error("Mã khôi phục không hợp lệ.");
  }

  const codes = new Set<string>();
  const ids = new Set<string>();
  for (const field of ["provider", "username", "email"]) {
    if (!isOptionalText(value, field, MAX_SHORT_TEXT_BYTES)) {
      throw new Error("Thông tin tài khoản khôi phục không hợp lệ.");
    }
  }
  for (const field of ["passwordId", "totpId"]) {
    if (!isOptionalText(value, field, MAX_FOREIGN_ID_BYTES)) {
      throw new Error("Liên kết mục Vault không hợp lệ.");
    }
  }
  if (!isOptionalText(value, "generatedAt", MAX_DATE_BYTES, isDateText)) {
    throw new Error("Ngày tạo bộ mã không hợp lệ.");
  }
  for (const entry of value.codes) {
    if (
      !isRecord(entry) ||
      !isText(entry.code, entry.id === undefined || (typeof entry.id === "string" && entry.id.startsWith("legacy-")) ? MAX_SECRET_BYTES : MAX_RECOVERY_CODE_BYTES, true) ||
      typeof entry.used !== "boolean"
    ) {
      throw new Error("Mã khôi phục không hợp lệ (mã mới tối đa 512 bytes UTF-8).");
    }
    if (entry.id !== undefined) {
      if (!isText(entry.id, MAX_ID_BYTES, true) || ids.has(entry.id) || !isTimestamp(entry.createdAt)) {
        throw new Error("ID hoặc ngày tạo mã khôi phục không hợp lệ / bị trùng.");
      }
      ids.add(entry.id);
      if (typeof entry.id === "string" && !entry.id.startsWith("legacy-") && /[\r\n\u0000]/.test(entry.code as string)) {
        throw new Error("Mã khôi phục mới phải nằm trên một dòng.");
      }
    }
    if ((entry.createdAt !== undefined && !isTimestamp(entry.createdAt)) ||
        (entry.usedAt !== undefined && (!isTimestamp(entry.usedAt) || !entry.used))) {
      throw new Error("Thời điểm sử dụng mã không hợp lệ.");
    }
    if (codes.has(entry.code)) {
      throw new Error("Mã khôi phục bị trùng.");
    }
    codes.add(entry.code);
  }
}

function validateCustomItem(
  value: unknown,
): asserts value is CustomItem {
  requireRecord(value);
  validateMetadata(value);
  if (
    !isText(value.notes, MAX_NOTES_BYTES) ||
    !isOptionalText(value, "description", MAX_NOTES_BYTES) ||
    !isOptionalText(value, "templateId", MAX_SHORT_TEXT_BYTES) ||
    !Array.isArray(value.fields) ||
    value.fields.length > MAX_CUSTOM_FIELDS
  ) {
    throw new Error("Mục tùy chỉnh không hợp lệ.");
  }

  const keys = new Set<string>();
  const ids = new Set<string>();
  const orders = new Set<number>();
  const fieldTypes: CustomFieldType[] = [
    "text",
    "secret",
    "password",
    "URL",
    "email",
    "number",
    "multiline",
    "date",
    "boolean",
    "code",
  ];

  for (const entry of value.fields) {
    if (!isRecord(entry)) {
      throw new Error("Trường tùy chỉnh không hợp lệ.");
    }
    const legacyValue = entry.id === undefined &&
      (entry.type === "URL" || entry.type === "number" || entry.type === "date");
    const maxValueBytes = entry.type === "code" || entry.type === "multiline"
      ? MAX_CONTENT_BYTES
      : entry.type === "URL"
        ? legacyValue ? MAX_SECRET_BYTES : MAX_URL_BYTES
        : entry.type === "email"
          ? MAX_SHORT_TEXT_BYTES
          : entry.type === "number" || entry.type === "date"
            ? legacyValue ? MAX_SECRET_BYTES : MAX_SHORT_TEXT_BYTES
            : entry.type === "boolean"
              ? 5
              : MAX_SECRET_BYTES;
    if (
      !isText(entry.key, MAX_SHORT_TEXT_BYTES, true) ||
      !isText(entry.value, maxValueBytes) ||
      typeof entry.revealed !== "boolean" ||
      !fieldTypes.includes(entry.type as CustomFieldType)
    ) {
      throw new Error("Trường tùy chỉnh không hợp lệ.");
    }
    if (keys.has(entry.key)) {
      throw new Error("Trường tùy chỉnh bị trùng.");
    }
    keys.add(entry.key);

    if (entry.id !== undefined) {
      if (!isText(entry.id, MAX_ID_BYTES, true) || ids.has(entry.id)) {
        throw new Error("ID trường tùy chỉnh không hợp lệ hoặc bị trùng.");
      }
      ids.add(entry.id);
    }
    if (entry.label !== undefined && !isText(entry.label, MAX_SHORT_TEXT_BYTES, true)) {
      throw new Error("Nhãn trường tùy chỉnh không hợp lệ.");
    }
    if (entry.sensitive !== undefined && typeof entry.sensitive !== "boolean") {
      throw new Error("Trạng thái nhạy cảm của trường không hợp lệ.");
    }
    if (entry.order !== undefined && (typeof entry.order !== "number" || !Number.isSafeInteger(entry.order) || entry.order < 0 || entry.order >= MAX_CUSTOM_FIELDS)) {
      throw new Error("Thứ tự trường tùy chỉnh không hợp lệ.");
    }
    if (typeof entry.order === "number") {
      if (orders.has(entry.order)) throw new Error("Thứ tự trường tùy chỉnh bị trùng.");
      orders.add(entry.order);
    }

    // Older V2 clients accepted arbitrary strings for URL, number and date.
    // Preserve those legacy fields while validating every newly introduced type.
    if (legacyValue) continue;
    if (entry.type === "URL" && entry.value !== "" && (!isText(entry.value, MAX_URL_BYTES) || !isSafeHttpUrl(entry.value as string))) {
      throw new Error("URL trường tùy chỉnh không hợp lệ.");
    }
    if (entry.type === "email" && entry.value !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.value as string)) {
      throw new Error("Email trường tùy chỉnh không hợp lệ.");
    }
    if (entry.type === "number" && entry.value !== "" && (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(entry.value as string) || !Number.isFinite(Number(entry.value)))) {
      throw new Error("Số trường tùy chỉnh không hợp lệ.");
    }
    if (entry.type === "date" && entry.value !== "" && (!/^\d{4}-\d{2}-\d{2}$/.test(entry.value as string) || !isDateText(entry.value as string) || new Date(entry.value as string).toISOString().slice(0, 10) !== entry.value)) {
      throw new Error("Ngày trường tùy chỉnh không hợp lệ.");
    }
    if (entry.type === "boolean" && entry.value !== "true" && entry.value !== "false") {
      throw new Error("Giá trị boolean của trường tùy chỉnh không hợp lệ.");
    }
  }
}

export function validateVaultItem(
  value: unknown,
): asserts value is VaultItem {
  if (!isRecord(value)) {
    throw new Error("Mục Vault không hợp lệ.");
  }

  switch (value.type) {
    case "totp":
      validateTotpItem(value);
      break;
    case "password":
      validatePasswordItem(value);
      break;
    case "api_key":
      validateApiKeyItem(value);
      break;
    case "ssh":
      validateSshItem(value);
      break;
    case "environment":
      validateEnvironmentItem(value);
      break;
    case "secure_note":
      validateSecureNoteItem(value);
      break;
    case "recovery_codes":
      validateRecoveryCodesItem(value);
      break;
    case "custom":
      validateCustomItem(value);
      break;
    default:
      throw new Error(
        "Loại mục Vault không được hỗ trợ.",
      );
  }

  validateItemBytes(value);
}

/**
 * V3 has one authoritative source for project membership and relationships.
 * The V2 string project field and the V2 Password/Recovery foreign keys are
 * therefore not allowed to carry values after the V2 -> V3 migration.
 */
function validateV3Item(value: unknown): asserts value is VaultItem {
  validateVaultItem(value);
  const item = value as VaultItem & {
    passwordId?: unknown;
    totpId?: unknown;
  };

  if (item.project !== undefined && item.project !== "") {
    throw new Error("Schema V3 yêu cầu membership Project thay cho project string.");
  }
  if (item.type === "password" && item.totpId !== undefined) {
    throw new Error("Schema V3 yêu cầu relationship thay cho totpId.");
  }
  if (item.type === "recovery_codes" &&
      (item.passwordId !== undefined || item.totpId !== undefined)) {
    throw new Error("Schema V3 yêu cầu relationship thay cho foreign ID legacy.");
  }
}

function validateItems(
  items: unknown,
  validate: (item: unknown) => void,
): void {
  if (
    !Array.isArray(items) ||
    items.length > MAX_ITEMS
  ) {
    throw new Error(
      "Phiên bản hoặc dữ liệu Vault không hợp lệ.",
    );
  }

  const ids = new Set<string>();

  for (const item of items) {
    validate(item);

    const id = (item as { id: string }).id;
    if (ids.has(id)) {
      throw new Error("Duplicate item ID");
    }
    ids.add(id);
  }
}

function validateSize(value: unknown): void {
  if (
    byteLength(JSON.stringify(value)) >
    MAX_VAULT_PLAINTEXT_BYTES
  ) {
    throw new Error(
      "Vault vượt giới hạn kích thước.",
    );
  }
}

export function validateV1Data(
  value: unknown,
): asserts value is VaultDataV1 {
  if (
    !isRecord(value) ||
    value.version !== 1
  ) {
    throw new Error(
      "Phiên bản Vault không hợp lệ.",
    );
  }

  if (
    !Array.isArray(value.items) ||
    Object.keys(value).length !== 2
  ) {
    throw new Error(
      "Dữ liệu Vault không hợp lệ.",
    );
  }

  validateSize(value);
  validateItems(value.items, validateAccount);
}

export function validateV2Data(
  value: unknown,
): asserts value is VaultDataV2 {
  if (
    !isRecord(value) ||
    value.version !== 2
  ) {
    throw new Error(
      "Phiên bản Vault không hợp lệ.",
    );
  }

  if (
    !Array.isArray(value.items) ||
    Object.keys(value).length !== 2
  ) {
    throw new Error(
      "Dữ liệu Vault không hợp lệ.",
    );
  }

  validateSize(value);
  validateItems(value.items, validateVaultItem);
}

export function validateV3Data(
  value: unknown,
): asserts value is VaultDataV3 {
  if (!isRecord(value) || value.version !== 3 ||
      ![5, 7].includes(Object.keys(value).length) ||
      Object.keys(value).some((key) => !["version", "items", "projects", "memberships", "relationships", "serviceGroups", "serviceMemberships"].includes(key)) ||
      (Object.keys(value).length === 7 && (!Object.hasOwn(value, "serviceGroups") || !Object.hasOwn(value, "serviceMemberships") || value.serviceGroups === undefined || value.serviceMemberships === undefined)) ||
      !Object.hasOwn(value, "items") ||
      !Object.hasOwn(value, "projects") ||
      !Object.hasOwn(value, "memberships") ||
      !Object.hasOwn(value, "relationships")) {
    throw new Error("Phiên bản hoặc dữ liệu Vault V3 không hợp lệ.");
  }

  if (!Array.isArray(value.projects) || value.projects.length > MAX_PROJECTS) {
    throw new Error("Danh sách Project không hợp lệ.");
  }

  const projectIds = new Set<string>();
  for (const project of value.projects) {
    validateProject(project);
    if (projectIds.has(project.id)) {
      throw new Error("Duplicate project ID");
    }
    projectIds.add(project.id);
  }

  const items = value.items as unknown[];
  validateItems(items, validateV3Item);
  for (const item of items as VaultItem[]) {
    if (!isText(item.id, MAX_ID_BYTES, true)) {
      throw new Error("Schema V3 yêu cầu item ID hợp lệ.");
    }
  }
  validateProjectMemberships(
    value.memberships,
    value.projects as Project[],
    value.items as { id: string }[],
  );
  validateItemRelationships(
    value.relationships,
    value.items as { id: string }[],
  );
  validateServiceGroups(value as unknown as VaultDataV3);
  validateSize(value);
}

export function validateVaultData(
  value: unknown,
): asserts value is VaultDataV1 | VaultDataV2 | VaultDataV3 {
  if (!isRecord(value)) {
    throw new Error(
      "Phiên bản hoặc dữ liệu Vault không hợp lệ.",
    );
  }

  assertSupportedSchemaVersion(value.version);

  if (value.version === 1) {
    validateV1Data(value);
    return;
  }

  if (value.version === 3) {
    validateV3Data(value);
    return;
  }

  validateV2Data(value);
}

export function isValidVaultData(
  value: unknown,
): boolean {
  try {
    validateVaultData(value);
    return true;
  } catch {
    return false;
  }
}
