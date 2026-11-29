import {
  bareHost,
  isValidHost,
  isValidIdentityPath,
  isValidPort,
  isValidUsername,
  type SshCommandInput,
} from "./ssh-command";

const ALIAS = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const RESERVED_ALIASES = new Set([
  "host",
  "match",
  "include",
]);

export interface SshConfigInput
  extends SshCommandInput {
  alias: string;
  serverAliveInterval?: number;
  connectTimeout?: number;
}

export function isValidAlias(value: string): boolean {
  if (!value || !ALIAS.test(value)) return false;
  if (value.startsWith("-")) return false;
  return !RESERVED_ALIASES.has(
    value.trim().toLowerCase(),
  );
}

function isValidInterval(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 86400
  );
}

function isValidTimeout(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 3600
  );
}

export function validateSshConfigInput(
  input: SshConfigInput,
): string | null {
  if (!isValidAlias(input.alias)) {
    return "Host Alias không hợp lệ.";
  }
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
  if (
    input.serverAliveInterval !== undefined &&
    !isValidInterval(input.serverAliveInterval)
  ) {
    return "ServerAliveInterval không hợp lệ.";
  }
  if (
    input.connectTimeout !== undefined &&
    !isValidTimeout(input.connectTimeout)
  ) {
    return "ConnectTimeout không hợp lệ.";
  }
  return null;
}

export function buildSshConfig(
  input: SshConfigInput,
): string {
  const error = validateSshConfigInput(input);
  if (error) throw new Error(error);

  const lines = [
    `Host ${input.alias}`,
    `    HostName ${bareHost(input.host)}`,
    `    User ${input.username}`,
    `    Port ${input.port}`,
  ];

  if (input.identityFile) {
    lines.push(
      `    IdentityFile ${input.identityFile}`,
    );
  }
  if (input.serverAliveInterval !== undefined) {
    lines.push(
      `    ServerAliveInterval ${input.serverAliveInterval}`,
    );
  }
  if (input.connectTimeout !== undefined) {
    lines.push(
      `    ConnectTimeout ${input.connectTimeout}`,
    );
  }

  return lines.join("\n");
}

export function trySshConfig(
  input: SshConfigInput,
): string | null {
  try {
    return buildSshConfig(input);
  } catch {
    return null;
  }
}

export function sshConfigFilename(
  alias: string,
): string {
  return `${isValidAlias(alias) ? alias : "toolnet-server"}.config`;
}
