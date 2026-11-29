export const ENV_FILENAME_PRESETS: readonly string[] = [
  ".env",
  ".env.local",
  ".env.development",
  ".env.development.local",
  ".env.testing",
  ".env.test",
  ".env.staging",
  ".env.production",
  ".env.production.local",
  ".env.example",
];

const CONTROL = /[\u0000-\u001F\u007F-\u009F]/;
const WINDOWS_DRIVE = /^[A-Za-z]:/;

function hasUnsafeCharacters(value: string): boolean {
  return (
    CONTROL.test(value) ||
    value.includes("\\") ||
    value.includes("..") ||
    value.includes(":") ||
    value.includes("\uFEFF")
  );
}

export function isValidEnvFilename(
  value: string,
): boolean {
  if (!value || value.length > 200) return false;
  if (hasUnsafeCharacters(value)) return false;
  if (value.startsWith("/")) return false;
  if (WINDOWS_DRIVE.test(value)) return false;
  return value === value.split("/").pop();
}

export function safeDownloadFilename(
  value: string,
): string {
  return isValidEnvFilename(value) ? value : ".env";
}

export function isValidRelativePath(
  value: string,
): boolean {
  if (!value) return true;
  if (value.length > 2048) return false;
  if (hasUnsafeCharacters(value)) return false;
  if (
    value.startsWith("/") ||
    WINDOWS_DRIVE.test(value)
  ) {
    return false;
  }
  return value
    .split("/")
    .every((part) => part !== "" && part !== "..");
}

export function filenameEnvironmentLabel(
  value: string,
): string {
  const name = value.toLowerCase();
  if (name.includes(".production")) return "Production";
  if (name.includes(".staging")) return "Staging";
  if (
    name.includes(".testing") ||
    name.includes(".test")
  ) {
    return "Testing";
  }
  if (name.includes(".development")) return "Development";
  if (name.includes(".local")) return "Local";
  if (name.includes(".example")) return "Template";
  return "Base";
}
