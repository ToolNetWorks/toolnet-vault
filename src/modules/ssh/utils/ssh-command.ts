const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F-\u009F]/;
const IDENTITY_PATH = /^[~./A-Za-z0-9_@+-]+$/;
const USERNAME = /^[A-Za-z_][A-Za-z0-9_.-]{0,31}$/;
const HOSTNAME_LABEL =
  /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;

export interface SshCommandInput {
  host: string;
  port: number;
  username: string;
  identityFile?: string;
  keyLabel?: string;
}

function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARACTERS.test(value);
}

export function isIPv4(value: string): boolean {
  if (!value || hasControlCharacters(value)) {
    return false;
  }

  const parts = value.split(".");
  if (parts.length !== 4) return false;

  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith("0")) {
      return false;
    }
    return Number(part) <= 255;
  });
}

export function isIPv6(value: string): boolean {
  if (!value || hasControlCharacters(value)) {
    return false;
  }

  let bare = value;
  if (value.startsWith("[")) {
    if (!value.endsWith("]")) return false;
    bare = value.slice(1, -1);
  }
  if (bare.includes("[") || bare.includes("]")) {
    return false;
  }
  if (bare.includes("%")) return false;
  if (bare.includes(":::")) return false;

  const sections = bare.split("::");
  if (sections.length > 2) return false;

  const head = sections[0]
    ? sections[0].split(":")
    : [];
  const tail =
    sections.length === 2 && sections[1]
      ? sections[1].split(":")
      : [];
  const groups = [...head, ...tail];

  if (
    groups.some(
      (group) =>
        !/^[0-9A-Fa-f]{1,4}$/.test(group),
    )
  ) {
    return false;
  }

  if (sections.length === 1) {
    return groups.length === 8;
  }

  return groups.length < 8;
}

export function isHostname(value: string): boolean {
  if (!value || hasControlCharacters(value)) {
    return false;
  }
  if (
    value.includes("[") ||
    value.includes("]") ||
    value.includes(":") ||
    value.includes("/") ||
    value.includes("@")
  ) {
    return false;
  }

  const normalized = value.endsWith(".")
    ? value.slice(0, -1)
    : value;

  if (!normalized || normalized.length > 253) {
    return false;
  }

  return normalized
    .split(".")
    .every(
      (label) =>
        label.length >= 1 &&
        label.length <= 63 &&
        HOSTNAME_LABEL.test(label),
    );
}

export function isValidHost(value: string): boolean {
  if (!value || value.length > 253) return false;
  if (hasControlCharacters(value)) return false;
  return (
    isIPv4(value) ||
    isIPv6(value) ||
    isHostname(value)
  );
}

export function isValidUsername(
  value: string,
): boolean {
  if (!value || hasControlCharacters(value)) {
    return false;
  }
  return USERNAME.test(value);
}

export function isValidPort(value: number): boolean {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 65535
  );
}

export function isValidIdentityPath(
  value: string,
): boolean {
  if (!value || hasControlCharacters(value)) {
    return false;
  }
  if (value.length > 2048) return false;
  if (value.startsWith("-")) return false;
  return IDENTITY_PATH.test(value);
}

export function bareHost(value: string): string {
  if (
    value.startsWith("[") &&
    value.endsWith("]")
  ) {
    return value.slice(1, -1);
  }
  return value;
}

export function validateSshCommandInput(
  input: SshCommandInput,
): string | null {
  if (!isValidHost(input.host)) {
    return "Hostname, IPv4 hoặc IPv6 không hợp lệ.";
  }
  if (!isValidUsername(input.username)) {
    return "Tên người dùng không hợp lệ.";
  }
  if (!isValidPort(input.port)) {
    return "Cổng SSH phải nằm trong khoảng 1 đến 65535.";
  }
  if (
    input.identityFile &&
    !isValidIdentityPath(input.identityFile)
  ) {
    return "Đường dẫn IdentityFile không hợp lệ.";
  }
  return null;
}

export function buildSshCommand(
  input: SshCommandInput,
): string {
  const error = validateSshCommandInput(input);
  if (error) throw new Error(error);

  const parts = ["ssh"];
  const address = bareHost(input.host);
  const target = isIPv6(address)
    ? `[${address}]`
    : address;

  if (input.identityFile) {
    parts.push("-i", input.identityFile);
  }
  if (input.port !== 22) {
    parts.push("-p", String(input.port));
  }

  parts.push(`${input.username}@${target}`);
  return parts.join(" ");
}

export function trySshCommand(
  input: SshCommandInput,
): string | null {
  try {
    return buildSshCommand(input);
  } catch {
    return null;
  }
}
