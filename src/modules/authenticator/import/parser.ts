import type { ImportResult } from "./types";

import { parseOtpAuth } from "./otpauth";
import {
  parseGoogleMigration,
} from "./google-migration";

export function parseImport(
  input: string,
): ImportResult {
  const value = input.trim();

  if (value.startsWith("otpauth-migration://")) {
    return parseGoogleMigration(value);
  }

  if (value.startsWith("otpauth://")) {
    return {
      accounts: [parseOtpAuth(value)],
      skipped: 0,
    };
  }

  throw new Error(
    "Không nhận diện được QR xác thực hai bước.",
  );
}
