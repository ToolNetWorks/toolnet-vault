const encoder = new TextEncoder();

const decoder = new TextDecoder(
  "utf-8",
  { fatal: true },
);

export function encodeText(
  value: string,
): Uint8Array<ArrayBuffer> {
  return encoder.encode(value);
}

export function decodeText(
  value: ArrayBuffer,
): string {
  return decoder.decode(value);
}

export function toBase64(
  bytes: Uint8Array,
): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

export function fromBase64(
  value: string,
): Uint8Array<ArrayBuffer> {
  if (
    !value ||
    value.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    throw new Error("Invalid Base64 data");
  }

  const binary = atob(value);

  const bytes = new Uint8Array(
    binary.length,
  );

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}
