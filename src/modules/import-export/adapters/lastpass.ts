import { parseOtpAuth } from "@/modules/authenticator/import/otpauth";

import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

export function lastpass(context: AdapterContext): AdapterResult {
  const warnings: string[] = [];
  const unsupportedFields = new Set<string>();
  const raw: RawImportItem[] = [];

  for (const record of context.records ?? []) {
    if (record.cells.every((cell) => cell.trim() === "")) continue;
    const url = record.get("url");
    const name = record.get("name", "title");
    const sourceId = `lp-${record.row}`;
    const grouping = record.get("grouping", "group");
    const extra = record.get("extra", "notes");
    const favorite = record.get("fav", "favorite");
    const common = {
      title: name,
      category: grouping,
      tags: favorite === "1" ? ["favorite"] : [],
    };

    const isSecureNote = /secure note/i.test(name) || /^http:\/\/sn\/?$/i.test(url);
    if (isSecureNote) {
      raw.push({
        sourceRow: record.row,
        sourceId,
        targetType: "secure_note",
        fields: { ...common, content: extra, format: "plaintext" },
      });
      unsupportedFields.add("secure-note-metadata");
      continue;
    }

    raw.push({
      sourceRow: record.row,
      sourceId,
      targetType: "password",
      fields: {
        ...common,
        serviceName: name,
        websiteUrl: url,
        username: record.get("username"),
        password: record.get("password"),
        notes: extra,
      },
    });

    const uri = record.get("totp", "otpauth", "otp");
    if (uri) {
      try {
        const parsed = parseOtpAuth(uri);
        raw.push({
          sourceRow: `${record.row}/totp`,
          sourceId: `${sourceId}-totp`,
          targetType: "totp",
          fields: {
            title: `${name} (OTP)`,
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
        warnings.push(`Dòng ${record.row}: TOTP LastPass không tương thích đã bị bỏ qua.`);
      }
    }
  }

  warnings.push("LastPass: record đặc thù ngoài login/secure note được báo cáo, không tự coi là website.");
  return { raw, warnings, unsupportedFields: [...unsupportedFields] };
}
