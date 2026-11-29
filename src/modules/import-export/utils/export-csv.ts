import { escapeCsvField } from "../parsers/csv-parser";

import type { PasswordItem } from "@/core/vault/schema/types";

export interface PasswordCsvOptions {
  /** Spreadsheet-safe mode changes the representation of risky values. */
  spreadsheetSafe?: boolean;
  includeToolNetColumns?: boolean;
}

export interface CsvExportResult {
  csv: string;
  formulaRiskCount: number;
  warning: string;
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function risky(value: string): boolean {
  return FORMULA_PREFIX.test(value);
}

/** RFC 4180 escaping, with an explicit, opt-in spreadsheet-safe mode. */
export function buildCsv(
  header: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const lines = [header, ...rows].map((row) =>
    row.map((cell) => escapeCsvField(cell)).join(","),
  );
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function buildPasswordCsv(
  items: readonly PasswordItem[],
  options: PasswordCsvOptions = {},
): CsvExportResult {
  const header = options.includeToolNetColumns
    ? ["Title", "URL", "Username", "Password", "Notes", "Category", "Project", "Tags"]
    : ["Title", "URL", "Username", "Password", "Notes"];

  let formulaRiskCount = 0;
  const rows = items.map((item) => {
    const values = [
      item.title,
      item.websiteUrl,
      item.username,
      item.password,
      item.notes,
      ...(options.includeToolNetColumns
        ? [item.category, item.project, item.tags.join(";")]
        : []),
    ];
    for (const value of values) {
      if (risky(value)) formulaRiskCount += 1;
    }
    return options.spreadsheetSafe
      ? values.map((value) => (risky(value) ? `'${value}` : value))
      : values;
  });

  const warning =
    formulaRiskCount > 0
      ? options.spreadsheetSafe
        ? `${formulaRiskCount} trường có khả năng bị hiểu là công thức; chế độ an toàn đã thêm dấu nháy đơn. Dữ liệu không còn giống bản gốc khi nhập lại.`
        : `${formulaRiskCount} trường có thể bị Excel hoặc Google Sheets hiểu là công thức. Không mở trực tiếp bằng bảng tính nếu không cần thiết. Mật khẩu không bị thay đổi.`
      : "";

  return {
    csv: buildCsv(header, rows),
    formulaRiskCount,
    warning,
  };
}
