import { decodeBase32 } from "@/modules/authenticator/base32";
import { parseOtpAuth } from "@/modules/authenticator/import/otpauth";

import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

type TotpFields = Record<string, string | number>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function totpFromValue(
  value: string,
  fallbackIssuer: string,
  fallbackAccount: string,
): TotpFields | null {
  if (!value.trim()) return null;
  if (value.trim().startsWith("otpauth://")) {
    try {
      const parsed = parseOtpAuth(value);
      return {
        issuer: parsed.issuer,
        account: parsed.account,
        secret: parsed.secret,
        algorithm: parsed.algorithm,
        digits: parsed.digits,
        period: parsed.period,
      };
    } catch {
      return null;
    }
  }
  const secret = value.toUpperCase().replace(/\s+/g, "").replace(/=+$/g, "");
  if (!secret || secret.length > 1024) return null;
  try {
    const bytes = decodeBase32(secret);
    bytes.fill(0);
  } catch {
    return null;
  }
  return {
    issuer: fallbackIssuer || "Authenticator",
    account: fallbackAccount,
    secret,
    algorithm: "SHA-1",
    digits: 6,
    period: 30,
  };
}

export function bitwarden(context: AdapterContext): AdapterResult {
  const warnings: string[] = [];
  const unsupportedFields = new Set<string>();
  const raw: RawImportItem[] = [];
  const folderAsProject = context.options.folderAs === "project";

  const pushTotp = (
    value: string,
    row: number | string,
    sourceId: string,
    title: string,
    username: string,
    issuer: string,
  ): string | undefined => {
    const totp = totpFromValue(value, issuer || title, username);
    if (!totp) {
      warnings.push(`Dòng ${row}: TOTP không hợp lệ đã bị bỏ qua.`);
      return undefined;
    }
    raw.push({
      sourceRow: `${row}/totp`,
      sourceId: `${sourceId}-totp`,
      targetType: "totp",
      fields: { title: `${title} (OTP)`, ...totp },
    });
    return `${sourceId}-totp`;
  };

  if (context.format === "bitwarden-csv") {
    for (const record of context.records ?? []) {
      if (record.cells.every((cell) => cell.trim() === "")) continue;
      const type = record.get("type").trim().toLowerCase();
      const sourceId = `bw-${record.row}`;
      const name = record.get("name", "title");
      const folder = record.get("folder");
      const category = folderAsProject ? "" : folder;
      const project = folderAsProject ? folder : "";
      const common = {
        title: name,
        category,
        project,
        tags: record.get("favorite") === "1" ? ["favorite"] : [],
      };

      if (type === "login" || type === "") {
        const passwordId = sourceId;
        raw.push({
          sourceRow: record.row,
          sourceId,
          targetType: "password",
          fields: {
            ...common,
            serviceName: name,
            websiteUrl: record.get("uri", "url"),
            username: record.get("username"),
            password: record.get("password"),
            notes: record.get("notes"),
          },
        });
        const totpId = pushTotp(
          record.get("totp"),
          record.row,
          passwordId,
          name,
          record.get("username"),
          name,
        );
        if (totpId) raw[raw.length - 2].links = { totpId };
      } else if (type === "secure note") {
        raw.push({
          sourceRow: record.row,
          sourceId,
          targetType: "secure_note",
          fields: { ...common, content: record.get("notes"), format: "plaintext" },
        });
      } else if (type === "card" || type === "identity") {
        if (!context.options.includeCardIdentity) {
          unsupportedFields.add(`item-type:${type}`);
          raw.push({
            sourceRow: record.row,
            sourceId,
            targetType: null,
            fields: {},
            unsupportedReason: `Item Bitwarden loại "${type}" chưa được nhập. Chọn thủ công nếu muốn lưu dưới Custom Item.`,
          });
        } else {
          raw.push({
            sourceRow: record.row,
            sourceId,
            targetType: "custom",
            fields: {
              ...common,
              title: `${name} (${type})`,
              fields: [`type:${type}`, `notes:${record.get("notes")}`],
            },
          });
        }
      } else {
        unsupportedFields.add(`item-type:${type}`);
        raw.push({
          sourceRow: record.row,
          sourceId,
          targetType: null,
          fields: {},
          unsupportedReason: `Loại item Bitwarden "${type || "không xác định"}" chưa được hỗ trợ.`,
        });
      }
    }
    warnings.push("Bitwarden CSV: attachment, passkey và SSH key không được nhập.");
    return { raw, warnings, unsupportedFields: [...unsupportedFields] };
  }

  const document = asRecord(context.json);
  const folders = new Map<string, string>();
  for (const folder of Array.isArray(document?.folders) ? document.folders : []) {
    const entry = asRecord(folder);
    if (entry && typeof entry.id === "string") {
      folders.set(entry.id, str(entry.name));
    }
  }

  const items = Array.isArray(document?.items) ? document.items : [];
  items.forEach((value, index) => {
    const item = asRecord(value);
    if (!item) return;
    const sourceId = `bw-json-${index}`;
    const name = str(item.name) || "Bitwarden item";
    const folderName = folders.get(str(item.folderId)) ?? "";
    const category = folderAsProject ? "" : folderName;
    const project = folderAsProject ? folderName : "";
    const common = {
      title: name,
      category,
      project,
      favorite: item.favorite === true,
    };
    const customFields = Array.isArray(item.fields)
      ? item.fields
          .map((field) => asRecord(field))
          .filter((field): field is Record<string, unknown> => field !== null)
          .map((field) => `${str(field.name)}:${str(field.value)}`)
          .filter((entry) => entry.split(":").slice(1).join(":").length > 0)
      : [];

    const kind = item.type;
    if (kind === 1) {
      const login = asRecord(item.login) ?? {};
      const uris = Array.isArray(login.uris) ? login.uris : [];
      const firstUri = asRecord(uris[0]);
      raw.push({
        sourceRow: index + 1,
        sourceId,
        targetType: "password",
        fields: {
          ...common,
          serviceName: name,
          websiteUrl: str(firstUri?.uri),
          username: str(login.username),
          password: str(login.password),
          notes: str(item.notes),
        },
      });
      const totpId = pushTotp(
        str(login.totp),
        index + 1,
        sourceId,
        name,
        str(login.username),
        name,
      );
      if (totpId) raw[raw.length - 2].links = { totpId };
      if (customFields.length) {
        raw.push({
          sourceRow: `${index + 1}/fields`,
          sourceId: `${sourceId}-fields`,
          targetType: "custom",
          fields: {
            ...common,
            title: `${name} (custom fields)`,
            fields: customFields,
          },
        });
        warnings.push(`Item ${index + 1}: custom fields được lưu thành Custom Item riêng.`);
      }
    } else if (kind === 2) {
      raw.push({
        sourceRow: index + 1,
        sourceId,
        targetType: "secure_note",
        fields: { ...common, content: str(item.notes), format: "markdown" },
      });
    } else if (kind === 3 || kind === 4) {
      const label = kind === 3 ? "card" : "identity";
      if (!context.options.includeCardIdentity) {
        unsupportedFields.add(`item-type:${label}`);
        raw.push({
          sourceRow: index + 1,
          sourceId,
          targetType: null,
          fields: {},
          unsupportedReason: `Item Bitwarden loại "${label}" chưa được nhập mặc định.`,
        });
      } else {
        const source = asRecord(item[label]) ?? {};
        raw.push({
          sourceRow: index + 1,
          sourceId,
          targetType: "custom",
          fields: {
            ...common,
            title: `${name} (${label})`,
            fields: [...customFields, ...Object.entries(source).map(([key, fieldValue]) => `${key}:${str(fieldValue)}`)],
          },
        });
      }
    } else {
      unsupportedFields.add(`item-type:${String(kind)}`);
      raw.push({
        sourceRow: index + 1,
        sourceId,
        targetType: null,
        fields: {},
        unsupportedReason: `Loại item Bitwarden ${String(kind)} chưa được hỗ trợ.`,
      });
    }
  });

  warnings.push("Không yêu cầu Master Password Bitwarden; chỉ đọc file export của người dùng.");
  return { raw, warnings, unsupportedFields: [...unsupportedFields] };
}
