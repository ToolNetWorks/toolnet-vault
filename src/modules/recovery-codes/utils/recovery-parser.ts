import { MAX_CONTENT_BYTES, MAX_RECOVERY_CODE_BYTES } from "@/core/vault/schema/limits";

export interface RecoveryImportLine {
  id: string;
  text: string;
  candidate: boolean;
  duplicate: boolean;
}

export function parseRecoveryLines(text: string): RecoveryImportLine[] {
  if (new TextEncoder().encode(text).length > MAX_CONTENT_BYTES) throw new Error("File / nội dung nhập tối đa 64 KiB UTF-8.");
  const seen = new Set<string>();
  return text.split(/\r\n|\n|\r/).filter((line) => line.trim().length > 0).map((line) => {
    const duplicate = seen.has(line);
    seen.add(line);
    // A suggestion only. Headings/instructions remain visible and unselected.
    const candidate = /^[\p{L}\p{N}][\p{L}\p{N}_-]{3,}$/u.test(line) && /\p{N}/u.test(line) &&
      new TextEncoder().encode(line).length <= MAX_RECOVERY_CODE_BYTES;
    return { id: crypto.randomUUID(), text: line, candidate, duplicate };
  });
}

export async function readRecoveryFile(file: File, canUse: () => boolean): Promise<RecoveryImportLine[] | null> {
  if (!canUse()) return null;
  if (!/\.txt$/i.test(file.name) || file.size > MAX_CONTENT_BYTES) throw new Error("Chọn file .txt UTF-8 tối đa 64 KiB.");
  const buffer = await file.arrayBuffer();
  try {
    if (!canUse()) return null;
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    if (!canUse()) return null;
    return parseRecoveryLines(text);
  } catch (cause) {
    if (cause instanceof TypeError) throw new Error("File không phải UTF-8 hợp lệ.");
    throw cause;
  } finally {
    new Uint8Array(buffer).fill(0);
  }
}
