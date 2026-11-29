import {
  decodeText,
  encodeText,
  fromBase64,
} from "@/core/crypto/encoding";
import {
  MAX_SSH_KEY_BYTES,
} from "@/core/vault/schema/limits";

export type SshKeyFormat =
  | "openssh-private"
  | "rsa-private"
  | "ec-private"
  | "pkcs8-private"
  | "encrypted-private"
  | "ed25519-public"
  | "rsa-public"
  | "ecdsa-public"
  | "unknown";

export type KeyTextResult =
  | { ok: true; bytes: number }
  | { ok: false; reason: string };

export type KeyFileResult =
  | { ok: true; text: string }
  | { ok: false; reason: string };

const FORBIDDEN_CONTROL =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function validateKeyText(
  value: string,
): KeyTextResult {
  if (typeof value !== "string") {
    return { ok: false, reason: "Nội dung không hợp lệ." };
  }

  const encoded = encodeText(value);
  if (encoded.byteLength === 0) {
    return { ok: false, reason: "Nội dung đang trống." };
  }
  if (encoded.byteLength > MAX_SSH_KEY_BYTES) {
    return {
      ok: false,
      reason: `Khóa vượt giới hạn ${MAX_SSH_KEY_BYTES} bytes.`,
    };
  }
  if (FORBIDDEN_CONTROL.test(value)) {
    return {
      ok: false,
      reason: "Khóa chứa ký tự điều khiển không hợp lệ.",
    };
  }
  if (decodeText(encoded.buffer) !== value) {
    return {
      ok: false,
      reason: "Khóa chứa UTF-8 không hợp lệ.",
    };
  }

  return { ok: true, bytes: encoded.byteLength };
}

export async function readKeyFile(
  file: File,
): Promise<KeyFileResult> {
  if (
    typeof file.size !== "number" ||
    file.size <= 0 ||
    file.size > MAX_SSH_KEY_BYTES
  ) {
    return {
      ok: false,
      reason: `File phải có kích thước từ 1 đến ${MAX_SSH_KEY_BYTES} bytes.`,
    };
  }

  const text = await file.text();
  const validated = validateKeyText(text);
  if (!validated.ok) {
    return { ok: false, reason: validated.reason };
  }

  return { ok: true, text };
}

export function detectKeyFormat(
  value: string,
): SshKeyFormat {
  const text = value.trim();

  if (
    value.includes(
      "-----BEGIN ENCRYPTED PRIVATE KEY-----",
    ) ||
    value.includes("Proc-Type: 4,ENCRYPTED")
  ) {
    return "encrypted-private";
  }
  if (
    value.includes(
      "-----BEGIN OPENSSH PRIVATE KEY-----",
    )
  ) {
    return "openssh-private";
  }
  if (
    value.includes(
      "-----BEGIN RSA PRIVATE KEY-----",
    )
  ) {
    return "rsa-private";
  }
  if (
    value.includes("-----BEGIN EC PRIVATE KEY-----")
  ) {
    return "ec-private";
  }
  if (
    value.includes("-----BEGIN PRIVATE KEY-----")
  ) {
    return "pkcs8-private";
  }
  if (/^ssh-ed25519\s/.test(text)) {
    return "ed25519-public";
  }
  if (/^ssh-rsa\s/.test(text)) {
    return "rsa-public";
  }
  if (
    /^ecdsa-sha2-nistp(?:256|384|521)\s/.test(text)
  ) {
    return "ecdsa-public";
  }
  return "unknown";
}

export function isPrivateKeyFormat(
  format: SshKeyFormat,
): boolean {
  return (
    format === "openssh-private" ||
    format === "rsa-private" ||
    format === "ec-private" ||
    format === "pkcs8-private" ||
    format === "encrypted-private"
  );
}

export function isPublicKeyFormat(
  format: SshKeyFormat,
): boolean {
  return (
    format === "ed25519-public" ||
    format === "rsa-public" ||
    format === "ecdsa-public"
  );
}

export function keyFormatLabel(
  format: SshKeyFormat,
): string {
  switch (format) {
    case "openssh-private":
      return "OpenSSH Private Key";
    case "rsa-private":
      return "RSA Private Key";
    case "ec-private":
      return "EC Private Key";
    case "pkcs8-private":
      return "PKCS#8 Private Key";
    case "encrypted-private":
      return "Encrypted Private Key";
    case "ed25519-public":
      return "ED25519 Public Key";
    case "rsa-public":
      return "RSA Public Key";
    case "ecdsa-public":
      return "ECDSA Public Key";
    case "unknown":
      return "Không nhận diện được";
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function sshPublicFingerprint(
  value: string,
): Promise<string | null> {
  const format = detectKeyFormat(value);
  if (!isPublicKeyFormat(format)) return null;

  const parts = value.trim().split(/\s+/);
  const blob = parts[1];
  if (!blob || blob.length % 4 !== 0) return null;

  let decoded: Uint8Array;
  try {
    decoded = fromBase64(blob);
  } catch {
    return null;
  }

  const digest = await crypto.subtle.digest(
    "SHA-256",
    decoded as BufferSource,
  );

  return `SHA256:${toBase64Url(
    new Uint8Array(digest),
  )}`;
}
