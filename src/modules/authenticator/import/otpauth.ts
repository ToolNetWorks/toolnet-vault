import type { ImportAccount } from "./types";
import type { TotpAlgorithm } from "../types";

import { decodeBase32 } from "../base32";

export function parseAlgorithm(
  value: string,
): TotpAlgorithm {
  switch (value.toUpperCase().replace(/-/g, "")) {
    case "SHA1":
      return "SHA-1";
    case "SHA256":
      return "SHA-256";
    case "SHA512":
      return "SHA-512";
    default:
      throw new Error(
        "Thuật toán OTP chưa được hỗ trợ.",
      );
  }
}

export function normalizeLabel(
  label: string,
  explicitIssuer = "",
): {
  issuer: string;
  account: string;
} {
  const index = label.indexOf(":");

  const prefix = index >= 0
    ? label.slice(0, index).trim()
    : "";

  const account = (
    index >= 0
      ? label.slice(index + 1)
      : label
  ).trim();

  const issuer =
    explicitIssuer.trim() ||
    prefix ||
    "Authenticator";

  if (
    !account ||
    account.length > 200 ||
    issuer.length > 100
  ) {
    throw new Error(
      "Thông tin tài khoản không hợp lệ.",
    );
  }

  return { issuer, account };
}

export function parseOtpAuth(
  input: string,
): ImportAccount {
  if (input.length > 8192) {
    throw new Error("URI quá dài.");
  }

  const url = new URL(input.trim());

  if (
    url.protocol !== "otpauth:" ||
    url.hostname !== "totp" ||
    url.username ||
    url.password ||
    url.port ||
    url.hash
  ) {
    throw new Error(
      "Chỉ hỗ trợ QR xác thực TOTP.",
    );
  }

  const params = url.searchParams;

  for (const key of [
    "secret",
    "issuer",
    "algorithm",
    "digits",
    "period",
  ]) {
    if (params.getAll(key).length > 1) {
      throw new Error("Tham số OTP bị trùng.");
    }
  }

  const secret = (params.get("secret") ?? "")
    .toUpperCase()
    .replace(/\s+/g, "");

  const bytes = decodeBase32(secret);
  bytes.fill(0);

  const digits = Number(
    params.get("digits") ?? "6",
  );

  const period = Number(
    params.get("period") ?? "30",
  );

  if (digits !== 6 && digits !== 8) {
    throw new Error("Số chữ số OTP không hợp lệ.");
  }

  if (
    !Number.isInteger(period) ||
    period < 1 ||
    period > 300
  ) {
    throw new Error("Chu kỳ OTP không hợp lệ.");
  }

  const label = decodeURIComponent(
    url.pathname.replace(/^\//, ""),
  );

  return {
    ...normalizeLabel(
      label,
      params.get("issuer") ?? "",
    ),

    secret: secret.replace(/=+$/, ""),

    algorithm: parseAlgorithm(
      params.get("algorithm") ?? "SHA1",
    ),

    digits,
    period,
  };
}
