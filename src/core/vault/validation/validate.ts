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
  MAX_SECRET_BYTES,
  MAX_SCOPES_BYTES,
  MAX_TOKEN_BYTES,
  MAX_SHORT_TEXT_BYTES,
  MAX_TAG_BYTES,
  MAX_TAGS,
  MAX_TITLE_BYTES,
  MAX_URL_BYTES,
  MAX_VAULT_PLAINTEXT_BYTES,
  MAX_CONTENT_BYTES,
} from "../schema/limits";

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
  SshItem,
  TotpItem,
  VaultDataV1,
  VaultDataV2,
  VaultItem,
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
    !isText(value.privateKey, MAX_SECRET_BYTES) ||
    !isText(value.publicKey, MAX_SECRET_BYTES) ||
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
    !Array.isArray(value.variables) ||
    value.variables.length > MAX_ENV_VARIABLES
  ) {
    throw new Error(
      "Thông tin biến môi trường không hợp lệ.",
    );
  }

  const keys = new Set<string>();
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
    if (keys.has(entry.key)) {
      throw new Error("Biến môi trường bị trùng.");
    }
    keys.add(entry.key);
  }
}

function validateSecureNoteItem(
  value: unknown,
): asserts value is SecureNoteItem {
  requireRecord(value);
  validateMetadata(value);
  if (!isText(value.content, MAX_CONTENT_BYTES, true)) {
    throw new Error("Nội dung ghi chú không hợp lệ.");
  }
}

function validateRecoveryCodesItem(
  value: unknown,
): asserts value is RecoveryCodesItem {
  requireRecord(value);
  validateMetadata(value);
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
  for (const entry of value.codes) {
    if (
      !isRecord(entry) ||
      !isText(entry.code, MAX_SECRET_BYTES, true) ||
      typeof entry.used !== "boolean"
    ) {
      throw new Error("Mã khôi phục không hợp lệ.");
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
    !Array.isArray(value.fields) ||
    value.fields.length > MAX_CUSTOM_FIELDS
  ) {
    throw new Error("Mục tùy chỉnh không hợp lệ.");
  }

  const keys = new Set<string>();
  const fieldTypes: CustomFieldType[] = [
    "text",
    "secret",
    "URL",
    "number",
    "multiline",
    "date",
  ];

  for (const entry of value.fields) {
    if (
      !isRecord(entry) ||
      !isText(entry.key, MAX_SHORT_TEXT_BYTES, true) ||
      !isText(entry.value, MAX_SECRET_BYTES) ||
      typeof entry.revealed !== "boolean" ||
      !fieldTypes.includes(entry.type as CustomFieldType)
    ) {
      throw new Error("Trường tùy chỉnh không hợp lệ.");
    }
    if (keys.has(entry.key)) {
      throw new Error("Trường tùy chỉnh bị trùng.");
    }
    keys.add(entry.key);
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

export function validateVaultData(
  value: unknown,
): asserts value is VaultDataV1 | VaultDataV2 {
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
