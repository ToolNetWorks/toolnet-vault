import {
  MAX_IMPORT_DEPTH,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_NODES,
  assertImportSize,
} from "../utils/import-limits";

export interface SafeJsonOptions {
  maxBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
}

export interface SafeJsonResult {
  value: unknown;
  warnings: string[];
}

const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * JSON.parse only — never eval / new Function — plus a structural walk that
 * rejects prototype-pollution keys, excessive depth and node counts. URLs in
 * the document are treated as inert strings.
 */
export function parseSafeJson(
  text: string,
  options: SafeJsonOptions = {},
): SafeJsonResult {
  const maxDepth = options.maxDepth ?? MAX_IMPORT_DEPTH;
  const maxNodes = options.maxNodes ?? MAX_IMPORT_NODES;

  assertImportSize(
    text,
    options.maxBytes ?? MAX_IMPORT_FILE_BYTES,
  );

  let value: unknown;
  try {
    value = JSON.parse(text, (key, parsed: unknown) => {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("JSON chứa khóa không được phép.");
      }
      return parsed;
    });
  } catch (cause) {
    if (cause instanceof Error && cause.message.includes("không được phép")) {
      throw cause;
    }
    throw new Error("JSON không hợp lệ.");
  }

  let nodes = 0;
  const stack: Array<{ value: unknown; depth: number }> = [
    { value, depth: 0 },
  ];
  while (stack.length) {
    const current = stack.pop();
    if (!current) break;
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("JSON có quá nhiều phần tử.");
    }
    if (current.depth > maxDepth) {
      throw new Error("JSON có cấu trúc quá sâu.");
    }
    if (Array.isArray(current.value)) {
      for (const entry of current.value) {
        stack.push({ value: entry, depth: current.depth + 1 });
      }
    } else if (typeof current.value === "object" && current.value !== null) {
      for (const entry of Object.values(current.value)) {
        stack.push({ value: entry, depth: current.depth + 1 });
      }
    }
  }

  return { value, warnings: [] };
}
