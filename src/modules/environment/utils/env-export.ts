import {
  safeDownloadFilename,
} from "./env-filename";

import {
  serializeEnv,
  type EnvVariable,
  type ParsedEnv,
} from "./env-parser";

export function assignmentText(
  variable: EnvVariable,
): string {
  return `${variable.key}=${variable.value}`;
}

export function fullEnvText(
  parsed: ParsedEnv,
): string {
  return serializeEnv(parsed);
}

export function downloadEnvFile(
  content: string,
  filename: string,
): void {
  const blob = new Blob([content], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeDownloadFilename(filename);
  anchor.click();
  window.setTimeout(
    () => URL.revokeObjectURL(url),
    1000,
  );
}
