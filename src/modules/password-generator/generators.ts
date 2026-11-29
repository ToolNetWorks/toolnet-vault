import { randomBytes as secureRandomBytes } from "@/core/crypto/random";
import { PASSPHRASE_WORDS } from "./wordlist";

export type RandomBytesSource = (length: number) => Uint8Array;

export interface PasswordGeneratorOptions {
  length?: number;
  lowercase?: boolean;
  uppercase?: boolean;
  numbers?: boolean;
  symbols?: boolean;
  excludeAmbiguous?: boolean;
  exclude?: string;
  randomBytes?: RandomBytesSource;
}

export interface PassphraseGeneratorOptions {
  words?: number;
  separator?: string;
  capitalize?: boolean;
  includeNumber?: boolean;
  randomBytes?: RandomBytesSource;
}

export interface PinGeneratorOptions {
  length?: number;
  randomBytes?: RandomBytesSource;
}

export interface TokenGeneratorOptions {
  bytes?: number;
  encoding?: "hex" | "base64url";
  randomBytes?: RandomBytesSource;
}

const LOWERCASE = "abcdefghijklmnopqrstuvwxyz";
const UPPERCASE = LOWERCASE.toUpperCase();
const NUMBERS = "0123456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{}:,.?";

function sourceOf(source?: RandomBytesSource): RandomBytesSource {
  return source ?? secureRandomBytes;
}

function bytesFrom(source: RandomBytesSource, length: number): Uint8Array {
  const bytes = source(length);
  if (!(bytes instanceof Uint8Array) || bytes.length !== length) {
    throw new Error("Nguồn ngẫu nhiên không hợp lệ.");
  }
  return bytes;
}

function integerOption(value: number | undefined, fallback: number, min: number, max: number, name: string): number {
  const result = value ?? fallback;
  if (!Number.isSafeInteger(result) || result < min || result > max) {
    throw new Error(`${name} không hợp lệ.`);
  }
  return result;
}

/** Rejection sampling avoids modulo bias when selecting a character. */
export function secureRandomIndex(maxExclusive: number, source?: RandomBytesSource): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 0x100000000) {
    throw new Error("Giới hạn ngẫu nhiên không hợp lệ.");
  }
  const random = sourceOf(source);
  const range = 0x100000000;
  const limit = Math.floor(range / maxExclusive) * maxExclusive;
  for (let attempt = 0; attempt < 1024; attempt += 1) {
    const bytes = bytesFrom(random, 4);
    const value = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0);
    bytes.fill(0);
    if (value < limit) return value % maxExclusive;
  }
  throw new Error("Nguồn ngẫu nhiên không tạo được giá trị phù hợp.");
}

export const randomInt = secureRandomIndex;

function choose(characters: string, source: RandomBytesSource): string {
  return characters[secureRandomIndex(characters.length, source)] ?? characters[0];
}

function chooseWord(source: RandomBytesSource): string {
  return PASSPHRASE_WORDS[secureRandomIndex(PASSPHRASE_WORDS.length, source)];
}

export function generatePassword(options: PasswordGeneratorOptions = {}): string {
  const length = integerOption(options.length, 20, 8, 128, "Độ dài mật khẩu");
  const source = sourceOf(options.randomBytes);
  const excluded = new Set(`${options.exclude ?? ""}${options.excludeAmbiguous ? "Il1O0o|" : ""}`);
  const pools = [
    options.lowercase !== false ? LOWERCASE : "",
    options.uppercase !== false ? UPPERCASE : "",
    options.numbers !== false ? NUMBERS : "",
    options.symbols !== false ? SYMBOLS : "",
  ].filter(Boolean).map((pool) => [...pool].filter((character) => !excluded.has(character)).join(""));
  if (!pools.length) throw new Error("Phải chọn ít nhất một nhóm ký tự.");
  if (pools.some((pool) => !pool)) throw new Error("Ký tự loại trừ làm trống nhóm đã chọn.");
  const all = pools.join("");
  // Sampling complete strings, then rejecting missing groups, is uniform over
  // all strings satisfying the selected policy.
  for (let attempt = 0; attempt < 1024; attempt += 1) {
    const value = Array.from({ length }, () => choose(all, source)).join("");
    if (pools.every((pool) => [...value].some((character) => pool.includes(character)))) return value;
  }
  throw new Error("Không thể sinh mật khẩu với cấu hình này.");
}

export function generatePassphrase(options: PassphraseGeneratorOptions = {}): string {
  const words = integerOption(options.words, 6, 4, 12, "Số từ");
  const separator = options.separator ?? "-";
  if (separator.length < 1 || separator.length > 8 || /[\r\n\u0000]/.test(separator)) throw new Error("Dấu phân cách không hợp lệ.");
  const source = sourceOf(options.randomBytes);
  const result = Array.from({ length: words }, () => {
    const word = chooseWord(source);
    return options.capitalize ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
  if (options.includeNumber) result.push(String(secureRandomIndex(100, source)).padStart(2, "0"));
  return result.join(separator);
}

export function generatePin(options: PinGeneratorOptions = {}): string {
  const length = integerOption(options.length, 6, 4, 32, "Độ dài PIN");
  const source = sourceOf(options.randomBytes);
  return Array.from({ length }, () => choose(NUMBERS, source)).join("");
}

export function generateToken(options: TokenGeneratorOptions = {}): string {
  const bytes = integerOption(options.bytes, 32, 8, 128, "Kích thước token");
  if (options.encoding !== undefined && options.encoding !== "hex" && options.encoding !== "base64url") throw new Error("Định dạng token không hợp lệ.");
  const value = bytesFrom(sourceOf(options.randomBytes), bytes);
  try {
    if (options.encoding === "base64url") {
      let binary = "";
      for (const byte of value) binary += String.fromCharCode(byte);
      return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    }
    return Array.from(value, (byte) => byte.toString(16).padStart(2, "0")).join("");
  } finally { value.fill(0); }
}

export function generateUuid(randomBytes?: RandomBytesSource): string {
  const bytes = bytesFrom(sourceOf(randomBytes), 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  bytes.fill(0);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const generateApiSecret = generateToken;
