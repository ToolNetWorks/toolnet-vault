import { xmlChildren, xmlText } from "../parsers/xml-parser";
import type { XmlNode } from "../parsers/xml-parser";
import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

const MAX_GROUP_DEPTH = 16;

function entryFields(entry: XmlNode): Map<string, string> {
  const result = new Map<string, string>();
  for (const stringNode of xmlChildren(entry, "String")) {
    const key = xmlText(stringNode, "Key");
    if (key) result.set(key, xmlText(stringNode, "Value"));
  }
  return result;
}

function walkGroup(
  group: XmlNode,
  path: string,
  depth: number,
  rows: RawImportItem[],
  warnings: string[],
  unsupported: Set<string>,
): void {
  if (depth > MAX_GROUP_DEPTH) {
    warnings.push("Cấu trúc group KeePass quá sâu; đã dừng ở nhóm hiện tại.");
    return;
  }
  const name = xmlText(group, "Name");
  const groupPath = [path, name].filter(Boolean).join(" / ");

  for (const entry of xmlChildren(group, "Entry")) {
    const fields = entryFields(entry);
    const sourceId = `kp-xml-${rows.length}`;
    const title = fields.get("Title") ?? "KeePass entry";
    const username = fields.get("UserName") ?? fields.get("Username") ?? "";
    const url = fields.get("URL") ?? "";
    const notes = fields.get("Notes") ?? "";
    const standard = new Set(["Title", "UserName", "Username", "Password", "URL", "Notes"]);
    const custom = [...fields.entries()]
      .filter(([key]) => !standard.has(key))
      .map(([key, value]) => `${key}:${value}`);

    rows.push({
      sourceRow: sourceId,
      sourceId,
      targetType: "password",
      fields: {
        title,
        serviceName: title,
        websiteUrl: url,
        username,
        password: fields.get("Password") ?? "",
        notes,
        category: groupPath,
      },
    });

    const seed =
      fields.get("TimeOtp-Secret-Base32") ??
      fields.get("TOTP Seed") ??
      fields.get("otp") ??
      "";
    if (seed) {
      rows.push({
        sourceRow: `${sourceId}/otp`,
        sourceId: `${sourceId}-totp`,
        targetType: "totp",
        fields: {
          title: `${title} (OTP)`,
          issuer: title,
          account: username,
          secret: seed.toUpperCase().replace(/\s+/g, "").replace(/=+$/g, ""),
          algorithm: "SHA-1",
          digits: 6,
          period: 30,
        },
      });
      rows[rows.length - 2].links = { totpId: `${sourceId}-totp` };
    }

    if (custom.length) {
      unsupported.add("keepass-custom-fields");
      rows.push({
        sourceRow: `${sourceId}/custom`,
        sourceId: `${sourceId}-custom`,
        targetType: "custom",
        fields: { title: `${title} (custom fields)`, fields: custom, category: groupPath },
      });
    }
  }

  for (const child of xmlChildren(group, "Group")) {
    walkGroup(child, groupPath, depth + 1, rows, warnings, unsupported);
  }
}

export function keepass(context: AdapterContext): AdapterResult {
  const warnings: string[] = ["KDBX không được giải mã; hãy export CSV hoặc XML từ KeePass."];
  const unsupported = new Set<string>();
  const raw: RawImportItem[] = [];

  if (context.format === "keepass-xml" && context.xml) {
    const root = context.xml;
    const rootGroup = xmlChildren(root, "Root")[0];
    if (rootGroup) {
      for (const group of xmlChildren(rootGroup, "Group")) {
        walkGroup(group, "", 0, raw, warnings, unsupported);
      }
      for (const entry of xmlChildren(rootGroup, "Entry")) {
        walkGroup(
          { ...rootGroup, children: [entry] },
          "",
          0,
          raw,
          warnings,
          unsupported,
        );
      }
    }
    warnings.push("Attachment và binary object trong XML KeePass không được xử lý.");
  } else {
    for (const record of context.records ?? []) {
      if (record.cells.every((cell) => cell.trim() === "")) continue;
      const sourceId = `kp-${record.row}`;
      const title = record.get("title", "name");
      const username = record.get("username", "user");
      raw.push({
        sourceRow: record.row,
        sourceId,
        targetType: "password",
        fields: {
          title,
          serviceName: title,
          websiteUrl: record.get("url", "website"),
          username,
          password: record.get("password"),
          notes: record.get("notes", "note"),
          category: record.get("group"),
          tags: record.get("tags"),
        },
      });
      const totp = record.get("totp", "otp");
      if (totp) {
        unsupported.add("keepass-totp-column");
        warnings.push(`Dòng ${record.row}: cột TOTP cần otpauth URI hợp lệ; giá trị thô không được chuyển đổi.`);
      }
    }
  }

  return { raw, warnings, unsupportedFields: [...unsupported] };
}
