import type {
  TotpOptions,
  TotpResult,
} from "./types";

import { decodeBase32 } from "./base32";

import {
  requireSecureCrypto,
} from "../../core/crypto/random";

const SUPPORTED_ALGORITHMS = [
  "SHA-1",
  "SHA-256",
  "SHA-512",
];

export async function generateTotp(
  options: TotpOptions,
  timestamp = Date.now(),
): Promise<TotpResult> {
  const {
    secret,
    algorithm,
    digits,
    period,
  } = options;

  if (!SUPPORTED_ALGORITHMS.includes(algorithm)) {
    throw new Error("Unsupported algorithm");
  }

  if (digits !== 6 && digits !== 8) {
    throw new Error("Invalid OTP digits");
  }

  if (
    !Number.isInteger(period) ||
    period < 1 ||
    period > 300
  ) {
    throw new Error("Invalid OTP period");
  }

  if (
    !Number.isSafeInteger(timestamp) ||
    timestamp < 0
  ) {
    throw new Error("Invalid timestamp");
  }

  const crypto = requireSecureCrypto();

  const secretBytes = decodeBase32(secret);

  const unixSeconds = Math.floor(
    timestamp / 1000,
  );

  const counter = BigInt(
    Math.floor(unixSeconds / period),
  );

  const message = new ArrayBuffer(8);

  new DataView(message).setBigUint64(
    0,
    counter,
    false,
  );

  let key: CryptoKey;

  try {
    key = await crypto.subtle.importKey(
      "raw",
      secretBytes,
      {
        name: "HMAC",
        hash: algorithm,
      },
      false,
      ["sign"],
    );
  } finally {
    secretBytes.fill(0);
  }

  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      key,
      message,
    ),
  );

  const offset =
    signature[signature.length - 1] & 0x0f;

  const binary =
    (
      ((signature[offset] & 0x7f) << 24) |
      ((signature[offset + 1] & 0xff) << 16) |
      ((signature[offset + 2] & 0xff) << 8) |
      (signature[offset + 3] & 0xff)
    ) >>> 0;

  const code = String(
    binary % 10 ** digits,
  ).padStart(digits, "0");

  const remaining =
    period - (unixSeconds % period);

  signature.fill(0);

  return {
    code,
    remaining,
    period,
  };
}
