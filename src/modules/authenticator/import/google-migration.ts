import type {
  ImportAccount,
  ImportResult,
} from "./types";

import { ProtobufReader } from "./protobuf-reader";
import { encodeBase32 } from "./base32-encoder";
import { normalizeLabel, parseAlgorithm } from "./otpauth";

function parseAccount(
  bytes: Uint8Array,
): ImportAccount {
  const reader = new ProtobufReader(bytes);

  let secret: Uint8Array | null = null;
  let name = "";
  let issuer = "";
  let algorithm = 0;
  let digits = 0;
  let type = 0;

  while (!reader.done) {
    const { field, wire } = reader.readTag();

    if (field === 1 && wire === 2) {
      secret = reader.readBytes();
      continue;
    }

    if (field === 2 && wire === 2) {
      name = reader.readString();
      continue;
    }

    if (field === 3 && wire === 2) {
      issuer = reader.readString();
      continue;
    }

    if (field === 4 && wire === 0) {
      algorithm = reader.readNumber();
      continue;
    }

    if (field === 5 && wire === 0) {
      digits = reader.readNumber();
      continue;
    }

    if (field === 6 && wire === 0) {
      type = reader.readNumber();
      continue;
    }

    reader.skip(wire);
  }

  // Google Authenticator: TOTP = 2.
  if (type !== 2 || !secret?.length) {
    throw new Error("Unsupported OTP type");
  }

  const algorithms: Record<number, string> = {
    0: "SHA1",
    1: "SHA1",
    2: "SHA256",
    3: "SHA512",
  };

  const selectedAlgorithm = algorithms[algorithm];

  if (!selectedAlgorithm) {
    throw new Error("Unsupported algorithm");
  }

  if (![0, 1, 2].includes(digits)) {
    throw new Error("Unsupported digits");
  }

  return {
    ...normalizeLabel(name, issuer),

    secret: encodeBase32(secret),
    algorithm: parseAlgorithm(selectedAlgorithm),
    digits: digits === 2 ? 8 : 6,
    period: 30,
  };
}

export function parseGoogleMigration(
  input: string,
): ImportResult {
  if (input.length > 262144) {
    throw new Error("Dữ liệu import quá lớn.");
  }

  const url = new URL(input.trim());

  if (
    url.protocol !== "otpauth-migration:" ||
    url.hostname !== "offline" ||
    url.username ||
    url.password ||
    url.port ||
    url.hash
  ) {
    throw new Error(
      "QR Google Authenticator không hợp lệ.",
    );
  }

  if (url.searchParams.getAll("data").length !== 1) {
    throw new Error("Missing migration data");
  }

  const encoded = (
    url.searchParams.get("data") ?? ""
  ).replace(/ /g, "+");

  if (
    !encoded ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
  ) {
    throw new Error("Invalid migration encoding");
  }

  const binary = atob(encoded);

  const bytes = Uint8Array.from(
    binary,
    (character) => character.charCodeAt(0),
  );

  const reader = new ProtobufReader(bytes);
  const accounts: ImportAccount[] = [];

  let skipped = 0;
  let total = 0;
  let version = 0;
  let batchSize = 1;
  let batchIndex = 0;

  try {
    while (!reader.done) {
      const { field, wire } = reader.readTag();

      if (field === 1 && wire === 2) {
        total += 1;

        if (total > 1000) {
          throw new Error(
            "Quá nhiều tài khoản trong một QR.",
          );
        }

        const payload = reader.readBytes();

        try {
          accounts.push(parseAccount(payload));
        } catch {
          skipped += 1;
        }

        continue;
      }

      if (field === 2 && wire === 0) {
        version = reader.readNumber();
        continue;
      }

      if (field === 3 && wire === 0) {
        batchSize = reader.readNumber();
        continue;
      }

      if (field === 4 && wire === 0) {
        batchIndex = reader.readNumber();
        continue;
      }

      reader.skip(wire);
    }

    if (version !== 1) {
      throw new Error(
        "Phiên bản Google Authenticator chưa được hỗ trợ.",
      );
    }

    if (
      batchSize < 1 ||
      batchSize > 1000 ||
      batchIndex < 0 ||
      batchIndex >= batchSize
    ) {
      throw new Error("Invalid migration batch");
    }

    if (!total) {
      throw new Error(
        "QR không chứa tài khoản.",
      );
    }

    return {
      accounts,
      skipped,
      batch: {
        size: batchSize,
        index: batchIndex,
      },
    };
  } finally {
    bytes.fill(0);
  }
}
