import {
  MAX_ENV_FILE_BYTES,
  MAX_ENV_VALUE_BYTES,
  MAX_ENV_VARIABLES,
} from "@/core/vault/schema/limits";
import { utf8Bytes } from "@/core/vault/validation/validate";

import type {
  ParsedEnv,
} from "./env-parser";

export type EnvIssueSeverity =
  | "error"
  | "warning";

export interface EnvIssue {
  severity: EnvIssueSeverity;
  code: string;
  message: string;
  key?: string;
  lineIndex?: number;
}

export interface EnvValidation {
  issues: EnvIssue[];
  errors: number;
  warnings: number;
  duplicates: string[];
  invalidNames: string[];
  emptyValues: string[];
}

const SUBSTITUTION =
  /\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|\$\([^)]*\)|`[^`]*`/;

export function validateEnv(
  parsed: ParsedEnv,
  templateKeys: string[] = [],
): EnvValidation {
  const issues: EnvIssue[] = [];
  const seen = new Map<string, number>();
  const duplicates: string[] = [];
  const invalidNames: string[] = [];
  const emptyValues: string[] = [];

  if (utf8Bytes(parsed.raw) > MAX_ENV_FILE_BYTES) {
    issues.push({
      severity: "error",
      code: "file-too-large",
      message: `Nội dung ENV vượt giới hạn ${MAX_ENV_FILE_BYTES} bytes.`,
    });
  }

  if (parsed.variables.length > MAX_ENV_VARIABLES) {
    issues.push({
      severity: "error",
      code: "too-many-variables",
      message: `Số biến vượt giới hạn ${MAX_ENV_VARIABLES}.`,
    });
  }

  for (const line of parsed.lines) {
    if (line.warning) {
      const unclosed = line.warning.includes(
        "chưa được đóng",
      );
      issues.push({
        severity: unclosed ? "error" : "warning",
        code: unclosed
          ? "unclosed-quote"
          : "unsupported-syntax",
        message: line.warning,
        lineIndex: line.index,
      });
    }
  }

  for (const variable of parsed.variables) {
    if (!variable.keyValid) {
      invalidNames.push(variable.key);
      issues.push({
        severity: "error",
        code: "invalid-name",
        message: `Tên biến không hợp lệ: ${variable.key}.`,
        key: variable.key,
        lineIndex: variable.lineIndex,
      });
    }

    const count = seen.get(variable.key) ?? 0;
    seen.set(variable.key, count + 1);
    if (count > 0 && !duplicates.includes(variable.key)) {
      duplicates.push(variable.key);
      issues.push({
        severity: "warning",
        code: "duplicate-key",
        message: `Biến ${variable.key} xuất hiện nhiều lần; giữ nguyên từng occurrence.`,
        key: variable.key,
        lineIndex: variable.lineIndex,
      });
    }

    if (variable.empty) {
      emptyValues.push(variable.key);
      issues.push({
        severity: "warning",
        code: "empty-value",
        message: `Biến ${variable.key} có giá trị trống.`,
        key: variable.key,
        lineIndex: variable.lineIndex,
      });
    }

    if (utf8Bytes(variable.value) > MAX_ENV_VALUE_BYTES) {
      issues.push({
        severity: "error",
        code: "value-too-large",
        message: `Giá trị ${variable.key} vượt giới hạn ${MAX_ENV_VALUE_BYTES} bytes.`,
        key: variable.key,
        lineIndex: variable.lineIndex,
      });
    }

    if (SUBSTITUTION.test(variable.value)) {
      issues.push({
        severity: "warning",
        code: "literal-substitution",
        message: `Biến ${variable.key} chứa cú pháp shell; được giữ nguyên dạng văn bản.`,
        key: variable.key,
        lineIndex: variable.lineIndex,
      });
    }
  }

  const present = new Set(parsed.variables.map((item) => item.key));
  for (const key of templateKeys) {
    if (!present.has(key)) {
      issues.push({
        severity: "warning",
        code: "missing-key",
        message: `Thiếu biến so với template: ${key}.`,
        key,
      });
    }
  }

  return {
    issues,
    errors: issues.filter(
      (issue) => issue.severity === "error",
    ).length,
    warnings: issues.filter(
      (issue) => issue.severity === "warning",
    ).length,
    duplicates,
    invalidNames,
    emptyValues,
  };
}

export function hasBlockingErrors(
  validation: EnvValidation,
): boolean {
  return validation.errors > 0;
}
