import { parseOtpAuth } from "@/modules/authenticator/import/otpauth";

import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

function asTotp(uri: string): ReturnType<typeof parseOtpAuth> | null {
  try {
    return parseOtpAuth(uri);
  } catch {
    return null;
  }
}

export function applePasswords(context: AdapterContext): AdapterResult {
  const warnings: string[] = [];
  const unsupportedFields = new Set<string>();
  const raw: RawImportItem[] = [];
  const records = context.records ?? [];

  for (const record of records) {
    if (record.cells.every((cell) => cell.trim() === "")) continue;
    const uri = record.get("otpauth", "otpauth uri", "one-time password");
    const sourceId = `apple-${record.row}`;
    const fields = {
      title: record.get("title"),
      serviceName: record.get("title"),
      websiteUrl: record.get("url", "website"),
      username: record.get("username"),
      password: record.get("password"),
      notes: record.get("notes", "note"),
    };
    raw.push({
      sourceRow: record.row,
      sourceId,
      targetType: "password",
      fields,
    });

    if (uri) {
      const parsed = asTotp(uri);
      if (parsed) {
        raw.push({
          sourceRow: `${record.row}/otpauth`,
          sourceId: `${sourceId}-totp`,
          targetType: "totp",
          fields: {
            title: `${fields.title || "Authenticator"} (OTP)`,
            issuer: parsed.issuer,
            account: parsed.account,
            secret: parsed.secret,
            algorithm: parsed.algorithm,
            digits: parsed.digits,
            period: parsed.period,
          },
        });
        raw[raw.length - 2].links = { totpId: `${sourceId}-totp` };
      } else {
        warnings.push(`Dòng ${record.row}: OTPAuth không hợp lệ đã bị bỏ qua.`);
      }
    }
  }

  warnings.push(
    "Apple Passwords CSV không chứa passkey, Wi-Fi password hay toàn bộ Keychain; chỉ các trường trong file được nhập.",
  );
  return { raw, warnings, unsupportedFields: [...unsupportedFields] };
}
