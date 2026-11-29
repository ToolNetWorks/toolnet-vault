export function requireSecureCrypto(): Crypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      "Web Crypto requires a secure context",
    );
  }

  return globalThis.crypto;
}

export function randomBytes(
  length: number,
): Uint8Array<ArrayBuffer> {
  if (
    !Number.isSafeInteger(length) ||
    length < 1 ||
    length > 65536
  ) {
    throw new Error("Invalid random byte length");
  }

  return requireSecureCrypto().getRandomValues(
    new Uint8Array(length),
  );
}
