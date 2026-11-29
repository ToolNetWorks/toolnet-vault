import type {
  AuthenticatorAccount,
} from "@/modules/authenticator/types";

import {
  decodeBase32,
} from "@/modules/authenticator/base32";

export interface VaultData {
  version: 1;
  items: AuthenticatorAccount[];
}

export const MAX_ITEMS = 1000;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isText(
  value: unknown,
  max: number,
  required = false,
): value is string {
  return (
    typeof value === "string" &&
    value.length <= max &&
    (!required || value.trim().length > 0)
  );
}

export function validateAccount(
  value: unknown,
): asserts value is AuthenticatorAccount {
  if (!isRecord(value)) {
    throw new Error("Invalid account");
  }

  if (
    value.type !== "totp" ||
    !isText(value.id, 100, true) ||
    !isText(value.issuer, 100, true) ||
    !isText(value.account, 200, true) ||
    !isText(value.category, 100) ||
    !isText(value.secret, 1024, true) ||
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
    if (
      typeof timestamp !== "number" ||
      !Number.isSafeInteger(timestamp) ||
      timestamp < 0
    ) {
      throw new Error("Invalid timestamp");
    }
  }

  const bytes = decodeBase32(value.secret);
  bytes.fill(0);
}

export function validateVaultData(
  value: unknown,
): asserts value is VaultData {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.items) ||
    value.items.length > MAX_ITEMS
  ) {
    throw new Error(
      "Phiên bản hoặc dữ liệu Vault không hợp lệ.",
    );
  }

  const ids = new Set<string>();

  for (const item of value.items) {
    validateAccount(item);

    if (ids.has(item.id)) {
      throw new Error("Duplicate account ID");
    }

    ids.add(item.id);
  }
}

export function upsertAccount(
  data: VaultData,
  account: AuthenticatorAccount,
): VaultData {
  validateAccount(account);

  const exists = data.items.some(
    (item) => item.id === account.id,
  );

  if (!exists && data.items.length >= MAX_ITEMS) {
    throw new Error("Đã đạt giới hạn tài khoản.");
  }

  const items = exists
    ? data.items.map((item) =>
        item.id === account.id ? account : item,
      )
    : [...data.items, account];

  return { version: 1, items };
}

export function removeAccount(
  data: VaultData,
  id: string,
): VaultData {
  return {
    version: 1,
    items: data.items.filter(
      (item) => item.id !== id,
    ),
  };
}
