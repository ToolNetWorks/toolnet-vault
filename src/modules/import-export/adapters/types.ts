import type { CsvParseResult, CsvRecord } from "../parsers/csv-parser";
import type { ImportFormat } from "../parsers/detect-format";
import type { XmlNode } from "../parsers/xml-parser";
import type { RawImportItem } from "../utils/import-normalization";

export interface CustomColumnMapping {
  targetType: import("@/core/vault/schema/types").VaultItemType | "unsupported";
  columns: Record<string, string>;
  defaultCategory?: string;
  defaultProject?: string;
}

export interface AdapterOptions {
  backupPassword?: string;
  folderAs?: "category" | "project";
  includeCardIdentity?: boolean;
  customMapping?: CustomColumnMapping;
}

export interface AdapterContext {
  sourceType: string;
  filename: string;
  text: string;
  format: ImportFormat;
  csv?: CsvParseResult;
  records?: CsvRecord[];
  json?: unknown;
  xml?: XmlNode;
  options: AdapterOptions;
}

export interface AdapterResult {
  raw: RawImportItem[];
  warnings: string[];
  unsupportedFields: string[];
}

export type ImportAdapter = (context: AdapterContext) => AdapterResult;

export function unsupportedResult(
  reason: string,
  warnings: string[] = [],
): AdapterResult {
  return { raw: [], warnings: [...warnings, reason], unsupportedFields: [] };
}
