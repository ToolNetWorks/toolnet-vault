const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function decodeBase32(
  input: string,
): Uint8Array<ArrayBuffer> {
  const normalized = input
    .toUpperCase()
    .replace(/\s+/g, "");

  if (
    !normalized ||
    normalized.length > 1024 ||
    !/^[A-Z2-7]+={0,6}$/.test(normalized)
  ) {
    throw new Error("Secret Key không hợp lệ");
  }

  const value = normalized.replace(/=+$/, "");

  if (
    ![0, 2, 4, 5, 7].includes(
      value.length % 8,
    )
  ) {
    throw new Error("Invalid Base32 length");
  }

  if (
    normalized.includes("=") &&
    normalized.length % 8 !== 0
  ) {
    throw new Error("Invalid Base32 padding");
  }

  const output: number[] = [];

  let buffer = 0;
  let bits = 0;

  for (const character of value) {
    const index = ALPHABET.indexOf(character);

    buffer = (buffer << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bits -= 8;

      output.push(
        (buffer >>> bits) & 0xff,
      );

      buffer &= (1 << bits) - 1;
    }
  }

  if (buffer !== 0 || output.length === 0) {
    throw new Error("Invalid Base32 encoding");
  }

  return new Uint8Array(output);
}
