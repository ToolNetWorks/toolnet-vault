import {
  MAX_IMPORT_FILE_BYTES,
  assertImportSize,
} from "./import-limits";

export interface ImportedFile {
  text: string;
  filename: string;
  bytes: number;
  hasBom: boolean;
}

/** Reads an import file entirely in the browser; never uploaded or persisted. */
export async function readImportFile(file: File): Promise<ImportedFile> {
  if (file.size < 1 || file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error("Kích thước file import không hợp lệ.");
  }
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength < 1 || buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
    throw new Error("Kích thước file import không hợp lệ.");
  }
  const bytes = new Uint8Array(buffer);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(buffer);
  } catch {
    bytes.fill(0);
    throw new Error("File không phải UTF-8 hợp lệ.");
  }
  assertImportSize(text);
  return {
    text,
    filename: file.name,
    bytes: buffer.byteLength,
    hasBom: bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf,
  };
}

export function pasteImport(text: string): ImportedFile {
  assertImportSize(text);
  return {
    text,
    filename: "",
    bytes: new TextEncoder().encode(text).byteLength,
    hasBom: text.startsWith("\uFEFF"),
  };
}
