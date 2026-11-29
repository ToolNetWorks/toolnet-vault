import {
  MAX_IMPORT_COLUMNS,
  MAX_IMPORT_FIELD_BYTES,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_RECORDS,
  assertImportSize,
} from "../utils/import-limits";

export interface CsvParseOptions {
  delimiter?: string;
  hasHeader?: boolean;
  maxBytes?: number;
  maxRows?: number;
  maxColumns?: number;
}

export interface CsvParseResult {
  header: string[];
  rows: string[][];
  delimiter: string;
  hasHeader: boolean;
  warnings: string[];
}

export interface CsvRecord {
  row: number;
  headers: readonly string[];
  cells: readonly string[];
  /** Case-insensitive header lookup. Values are returned byte-for-byte. */
  get(...names: string[]): string;
}

const BOM = "\uFEFF";

function sniffDelimiter(text: string): string {
  const sample = text.slice(0, 8192);
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestCount = -1;
  for (const candidate of candidates) {
    let count = 0;
    let quoted = false;
    for (let i = 0; i < sample.length; i += 1) {
      const char = sample[i];
      if (quoted) {
        if (char === '"') {
          if (sample[i + 1] === '"') i += 1;
          else quoted = false;
        }
        continue;
      }
      if (char === '"') quoted = true;
      else if (char === candidate) count += 1;
      else if (char === "\n" || char === "\r") break;
    }
    if (count > bestCount) {
      bestCount = count;
      best = candidate;
    }
  }
  return best;
}

/**
 * RFC 4180-style parser. Quoted fields, doubled quotes, embedded newlines,
 * empty fields and leading/trailing whitespace are all preserved exactly —
 * passwords and tokens are never trimmed or coerced.
 */
export function parseCsv(
  text: string,
  options: CsvParseOptions = {},
): CsvParseResult {
  const maxBytes = options.maxBytes ?? MAX_IMPORT_FILE_BYTES;
  assertImportSize(text, maxBytes);

  const delimiter = options.delimiter ?? sniffDelimiter(text);
  if (
    delimiter.length !== 1 ||
    delimiter === '"' ||
    delimiter === "\n" ||
    delimiter === "\r"
  ) {
    throw new Error("Dấu phân cách CSV không hợp lệ.");
  }

  const maxRows = options.maxRows ?? MAX_IMPORT_RECORDS;
  const maxColumns = options.maxColumns ?? MAX_IMPORT_COLUMNS;
  const hasHeader = options.hasHeader !== false;
  const warnings: string[] = [];
  const source = text.startsWith(BOM) ? text.slice(BOM.length) : text;

  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let sawQuote = false;

  const finishField = (): void => {
    if (row.length >= maxColumns) {
      throw new Error(`CSV có quá ${maxColumns} cột.`);
    }
    if (utf8FieldLength(field) > MAX_IMPORT_FIELD_BYTES) {
      throw new Error("Một trường CSV vượt giới hạn kích thước.");
    }
    row.push(field);
    field = "";
    sawQuote = false;
  };

  const finishRow = (): void => {
    finishField();
    if (records.length >= maxRows) {
      throw new Error(`CSV có quá ${maxRows} dòng.`);
    }
    records.push(row);
    row = [];
  };

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field.length === 0 && !sawQuote) {
      quoted = true;
      sawQuote = true;
      continue;
    }
    if (char === delimiter) {
      finishField();
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      finishRow();
      continue;
    }
    field += char;
  }

  if (quoted) {
    throw new Error("CSV có trường đặt trong dấu ngoặc kép chưa đóng.");
  }
  if (field.length > 0 || row.length > 0) {
    finishRow();
  }

  if (records.length === 0) {
    throw new Error("CSV không có dữ liệu.");
  }

  const header = hasHeader
    ? records[0].map((value) => value.replace(/^\uFEFF/, ""))
    : records[0].map((_, index) => `column_${index + 1}`);
  const rows = hasHeader ? records.slice(1) : records;

  if (new Set(header).size !== header.length) {
    warnings.push("CSV có tên cột trùng nhau; cột đầu tiên sẽ được ưu tiên.");
  }

  return { header, rows, delimiter, hasHeader, warnings };
}

const fieldEncoder = new TextEncoder();

function utf8FieldLength(value: string): number {
  return fieldEncoder.encode(value).byteLength;
}

export function csvRecords(result: CsvParseResult): CsvRecord[] {
  const normalized = result.header.map((name) =>
    name.trim().toLowerCase(),
  );
  return result.rows.map((cells, index) => ({
    row: index + (result.hasHeader ? 2 : 1),
    headers: result.header,
    cells,
    get(...names: string[]): string {
      const wanted = new Set(names.map((name) => name.trim().toLowerCase()));
      for (let i = 0; i < normalized.length; i += 1) {
        if (wanted.has(normalized[i]) && cells[i] !== "") return cells[i];
      }
      return "";
    },
  }));
}

/** Exported for the export side so CSV writing uses the inverse of this parser. */
export function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
