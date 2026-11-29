import { decodeBase32 } from "@/modules/authenticator/base32";
import { parseImport } from "@/modules/authenticator/import/parser";

import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

export function authenticator(context: AdapterContext): AdapterResult {
  const warnings: string[] = [];
  const unsupportedFields: string[] = [];
  const raw: RawImportItem[] = [];
  const lines = context.text
    .split(/\r\n|\n|\r/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 2000);

  lines.forEach((line, index) => {
    const sourceRow = index + 1;
    try {
      const parsed = parseImport(line);
      for (const account of parsed.accounts) {
        raw.push({
          sourceRow,
          targetType: "totp",
          fields: {
            title: account.issuer || "Authenticator",
            issuer: account.issuer,
            account: account.account,
            secret: account.secret,
            algorithm: account.algorithm,
            digits: account.digits,
            period: account.period,
          },
        });
      }
      if (parsed.skipped > 0) {
        warnings.push(`Dòng ${sourceRow}: ${parsed.skipped} tài khoản QR bị bỏ qua.`);
      }
      return;
    } catch {
      // Fall through to explicit unsupported / base32 handling.
    }

    if (/^otpauth:\/\/hotp/i.test(line)) {
      unsupportedFields.push("hotp");
      raw.push({
        sourceRow,
        targetType: null,
        fields: {},
        unsupportedReason: "HOTP không được hỗ trợ và không được tự động chuyển thành TOTP.",
      });
      return;
    }

    const secret = line.toUpperCase().replace(/\s+/g, "").replace(/=+$/g, "");
    if (/^[A-Z2-7]+$/.test(secret)) {
      try {
        const bytes = decodeBase32(secret);
        bytes.fill(0);
        raw.push({
          sourceRow,
          targetType: "totp",
          fields: {
            title: "Authenticator",
            issuer: "Authenticator",
            account: "",
            secret,
            algorithm: "SHA-1",
            digits: 6,
            period: 30,
          },
        });
        warnings.push(`Dòng ${sourceRow}: Base32 thô được nhập với issuer mặc định.`);
        return;
      } catch {
        // Invalid base32 below.
      }
    }

    warnings.push(`Dòng ${sourceRow}: định dạng OTP không hợp lệ đã bị bỏ qua.`);
  });

  warnings.push("Không thay đổi mã OTP của tài khoản đã tồn tại; chỉ bổ sung item mới.");
  return { raw, warnings, unsupportedFields };
}
