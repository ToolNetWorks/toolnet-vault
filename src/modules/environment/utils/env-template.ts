import type {
  ParsedEnv,
} from "./env-parser";

export interface TemplateOptions {
  includeComments?: boolean;
  placeholder?: string;
}

export function buildSafeTemplate(
  parsed: ParsedEnv,
  options: TemplateOptions = {},
): string {
  const includeComments =
    options.includeComments === true;
  const placeholder = options.placeholder ?? "";

  const lines = parsed.lines
    .filter((line) => {
      if (line.kind === "assignment") return true;
      if (!includeComments) return false;
      return (
        line.kind === "comment" ||
        line.kind === "blank" ||
        line.kind === "unsupported"
      );
    })
    .map((line) => {
      if (line.kind === "assignment" && line.assignment) {
        return (
          line.assignment.exportPrefix +
          line.assignment.keyRaw +
          "=" +
          placeholder +
          line.eol
        );
      }
      return line.raw;
    });

  return (
    (parsed.hasBom ? "\uFEFF" : "") + lines.join("")
  );
}

export function templateKeys(
  parsed: ParsedEnv,
): string[] {
  return parsed.variables.map((variable) => variable.key);
}
