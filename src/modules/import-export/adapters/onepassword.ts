import { parseOtpAuth } from "@/modules/authenticator/import/otpauth";

import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

export function onePassword(context: AdapterContext): AdapterResult {
  const warnings = [
    "1PUX/KDBX-style archive không được hỗ trợ: giải nén và giải mã chưa được kiểm chứng. Hãy export CSV từ 1Password.",
  ];
  const raw: RawImportItem[] = [];

  for (const record of context.records ?? []) {
    if (record.cells.every((cell) => cell.trim() === "")) continue;
    const sourceId = `1p-${record.row}`;
    const title = record.get("title", "name");
    const username = record.get("username");
    const uri = record.get("otpauth", "otpauth uri", "one-time password");
    raw.push({
      sourceRow: record.row,
      sourceId,
      targetType: "password",
      fields: {
        title,
        serviceName: title,
        websiteUrl: record.get("website", "url"),
        username,
        password: record.get("password"),
        notes: record.get("notes", "note"),
        tags: record.get("tags"),
        category: record.get("category"),
        favorite: record.get("favorite", "favourite"),
      },
    });

    if (uri) {
      try {
        const parsed = parseOtpAuth(uri);
        raw.push({
          sourceRow: `${record.row}/otpauth`,
          sourceId: `${sourceId}-totp`,
          targetType: "totp",
          fields: {
            title: `${title} (OTP)`,
            issuer: parsed.issuer,
            account: parsed.account,
            secret: parsed.secret,
            algorithm: parsed.algorithm,
            digits: parsed.digits,
            period: parsed.period,
          },
        });
        raw[raw.length - 2].links = { totpId: `${sourceId}-totp` };
      } catch {
        warnings.push(`Dòng ${record.row}: OTPAuth không hợp lệ đã bị bỏ qua.`);
      }
    }
  }

  return {
    raw,
    warnings,
    unsupportedFields: [
      "archived",
      "security questions",
      "linked items",
      "custom fields",
      ...(context.format === "generic-json" ? ["1pux"] : []),
    ],
  };
}
