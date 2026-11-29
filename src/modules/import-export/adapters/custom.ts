import { VAULT_ITEM_TYPES } from "@/core/vault/schema/types";
import type { VaultItemType } from "@/core/vault/schema/types";

import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function scalar(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return "";
}

export function customCsv(context: AdapterContext): AdapterResult {
  const mapping = context.options.customMapping;
  if (!mapping || mapping.targetType === "unsupported") {
    return {
      raw: [],
      warnings: ["Custom CSV cần ánh xạ cột trước khi phân tích."],
      unsupportedFields: [],
    };
  }

  const warnings: string[] = [];
  const unsupportedFields = new Set<string>();
  const raw: RawImportItem[] = [];
  const headers = context.csv?.header ?? [];

  for (const record of context.records ?? []) {
    if (record.cells.every((cell) => cell.trim() === "")) continue;
    const fields: Record<string, string> = {
      category: mapping.defaultCategory ?? "",
      project: mapping.defaultProject ?? "",
    };
    headers.forEach((header, index) => {
      const target = mapping.columns[header];
      if (!target || target === "__ignore__") {
        unsupportedFields.add(header);
        return;
      }
      fields[target] = record.cells[index];
    });
    raw.push({
      sourceRow: record.row,
      targetType: mapping.targetType as VaultItemType,
      fields,
    });
  }

  warnings.push(
    "Ánh xạ chỉ lưu cấu hình tên cột; không lưu giá trị bí mật vào bộ nhớ trình duyệt.",
  );
  return { raw, warnings, unsupportedFields: [...unsupportedFields] };
}

export function customJson(context: AdapterContext): AdapterResult {
  const warnings: string[] = [];
  const unsupportedFields = new Set<string>();
  const raw: RawImportItem[] = [];
  const document = asRecord(context.json);
  const source = Array.isArray(context.json)
    ? context.json
    : Array.isArray(document?.items)
      ? document.items
      : [];

  source.forEach((entry, index) => {
    const item = asRecord(entry);
    if (!item) {
      warnings.push(`Item ${index + 1} không phải đối tượng.`);
      return;
    }
    const type = scalar(item.type);
    if (!VAULT_ITEM_TYPES.includes(type as VaultItemType)) {
      unsupportedFields.add(`type:${type || "missing"}`);
      raw.push({
        sourceRow: index + 1,
        targetType: null,
        fields: {},
        unsupportedReason: `Loại item "${type || "không xác định"}" không được hỗ trợ.`,
      });
      return;
    }

    const fields: Record<string, string | string[] | boolean | number> = {};
    for (const [key, value] of Object.entries(item)) {
      if (key === "type" || key === "id" || key === "createdAt" || key === "updatedAt") {
        continue;
      }
      if (Array.isArray(value) && value.every((part) => typeof part === "string")) {
        fields[key] = value as string[];
      } else if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        fields[key] = value;
      } else if (value !== null) {
        unsupportedFields.add(key);
      }
    }
    raw.push({ sourceRow: index + 1, targetType: type as VaultItemType, fields });
  });

  return { raw, warnings, unsupportedFields: [...unsupportedFields] };
}
