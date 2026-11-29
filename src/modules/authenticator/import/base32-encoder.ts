const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function encodeBase32(
  bytes: Uint8Array,
): string {
  if (!bytes.length || bytes.length > 640) {
    throw new Error("Invalid secret length");
  }

  let result = "";
  let buffer = 0;
  let bits = 0;

  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      bits -= 5;

      result += ALPHABET[
        (buffer >>> bits) & 31
      ];
    }

    buffer &= (1 << bits) - 1;
  }

  if (bits > 0) {
    result += ALPHABET[
      (buffer << (5 - bits)) & 31
    ];
  }

  return result;
}
