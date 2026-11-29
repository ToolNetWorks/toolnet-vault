import {
  MAX_ENV_FILE_BYTES,
} from "@/core/vault/schema/limits";

import {
  parseEnv,
} from "./env-parser";

import {
  validateEnv,
  type EnvValidation,
} from "./env-validation";

export type EnvImportResult =
  | {
      ok: true;
      raw: string;
      bytes: number;
      variableCount: number;
      hasBom: boolean;
      validation: EnvValidation;
    }
  | { ok: false; reason: string };

function inspect(
  raw: string,
  bytes: number,
): EnvImportResult {
  const parsed = parseEnv(raw);
  return {
    ok: true,
    raw,
    bytes,
    variableCount: parsed.variables.length,
    hasBom: parsed.hasBom,
    validation: validateEnv(parsed),
  };
}

export async function readEnvFile(
  file: File,
): Promise<EnvImportResult> {
  if (
    typeof file.size !== "number" ||
    file.size <= 0 ||
    file.size > MAX_ENV_FILE_BYTES
  ) {
    return {
      ok: false,
      reason: `File ENV phải có kích thước từ 1 đến ${MAX_ENV_FILE_BYTES} bytes.`,
    };
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    return {
      ok: false,
      reason: "Không thể đọc file ENV.",
    };
  }

  if (buffer.byteLength > MAX_ENV_FILE_BYTES) {
    return {
      ok: false,
      reason: `File ENV vượt giới hạn ${MAX_ENV_FILE_BYTES} bytes.`,
    };
  }

  let raw: string;
  try {
    raw = new TextDecoder("utf-8", {
      fatal: true,
      ignoreBOM: true,
    }).decode(buffer);
  } catch {
    return {
      ok: false,
      reason: "File ENV không phải UTF-8 hợp lệ.",
    };
  }

  return inspect(raw, buffer.byteLength);
}

export function inspectPastedEnv(
  raw: string,
): EnvImportResult {
  if (!raw) {
    return {
      ok: false,
      reason: "Nội dung ENV đang trống.",
    };
  }

  const bytes = new TextEncoder().encode(raw).byteLength;
  if (bytes > MAX_ENV_FILE_BYTES) {
    return {
      ok: false,
      reason: `Nội dung ENV vượt giới hạn ${MAX_ENV_FILE_BYTES} bytes.`,
    };
  }

  return inspect(raw, bytes);
}
