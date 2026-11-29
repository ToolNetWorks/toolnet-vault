import type { RawImportItem } from "../utils/import-normalization";
import type { AdapterContext, AdapterResult } from "./types";

export interface BrowserColumns {
  title: string[];
  url: string[];
  username: string[];
  password: string[];
  notes: string[];
  unsupported?: string[];
}

export function readBrowserCsv(
  context: AdapterContext,
  columns: BrowserColumns,
  note: string,
): AdapterResult {
  const warnings: string[] = [];
  const unsupportedFields = [...(columns.unsupported ?? [])];
  const raw: RawImportItem[] = [];

  for (const record of context.records ?? []) {
    if (record.cells.every((cell) => cell.trim() === "")) continue;
    const password = record.get(...columns.password);
    if (!password) {
      warnings.push(`Dòng ${record.row}: thiếu mật khẩu đã bị bỏ qua.`);
      continue;
    }
    raw.push({
      sourceRow: record.row,
      targetType: "password",
      fields: {
        title: record.get(...columns.title),
        serviceName: record.get(...columns.title),
        websiteUrl: record.get(...columns.url),
        username: record.get(...columns.username),
        password,
        notes: record.get(...columns.notes),
      },
    });
  }

  warnings.push(note);
  return { raw, warnings, unsupportedFields };
}
