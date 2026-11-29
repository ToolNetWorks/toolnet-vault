import test from "node:test";
import assert from "node:assert/strict";

import {
  parseImport,
} from "../src/modules/authenticator/import/parser";

import {
  encodeBase32,
} from "../src/modules/authenticator/import/base32-encoder";

import {
  prepareImport,
} from "../src/modules/authenticator/import/deduplicate";

const SECRET = "JBSWY3DPEHPK3PXP";

const URI =
  `otpauth://totp/Google:test@example.com` +
  `?secret=${SECRET}&issuer=Google`;

function varint(value: number): Buffer {
  const output: number[] = [];

  while (value >= 128) {
    output.push((value % 128) | 128);
    value = Math.floor(value / 128);
  }

  output.push(value);

  return Buffer.from(output);
}

function integer(
  field: number,
  value: number,
): Buffer {
  return Buffer.concat([
    varint(field * 8),
    varint(value),
  ]);
}

function bytes(
  field: number,
  value: Buffer,
): Buffer {
  return Buffer.concat([
    varint(field * 8 + 2),
    varint(value.length),
    value,
  ]);
}

function migrationAccount(type: number): Buffer {
  return Buffer.concat([
    bytes(1, Buffer.from("Hello!")),
    bytes(2, Buffer.from("test@example.com")),
    bytes(3, Buffer.from("ToolNet")),
    integer(4, 1),
    integer(5, 1),
    integer(6, type),
  ]);
}

function migrationUri(version = 1): string {
  const payload = Buffer.concat([
    bytes(1, migrationAccount(2)),
    bytes(1, migrationAccount(1)),
    integer(2, version),
    integer(3, 2),
    integer(4, 1),
  ]);

  return (
    "otpauth-migration://offline?data=" +
    encodeURIComponent(
      payload.toString("base64"),
    )
  );
}

test("Imports standard TOTP URI", () => {
  const result = parseImport(URI);

  assert.equal(result.accounts.length, 1);

  const account = result.accounts[0];

  assert.equal(account.issuer, "Google");
  assert.equal(account.account, "test@example.com");
  assert.equal(account.secret, SECRET);
  assert.equal(account.digits, 6);
  assert.equal(account.period, 30);
});

test("Imports advanced OTP configuration", () => {
  const result = parseImport(
    URI + "&algorithm=SHA256&digits=8&period=60",
  );

  const account = result.accounts[0];

  assert.equal(account.algorithm, "SHA-256");
  assert.equal(account.digits, 8);
  assert.equal(account.period, 60);
});

test("Rejects unsupported HOTP URI", () => {
  assert.throws(() =>
    parseImport(
      URI.replace("totp/", "hotp/"),
    ),
  );
});

test("Rejects duplicated parameters", () => {
  assert.throws(() =>
    parseImport(
      URI + "&secret=AAAA",
    ),
  );
});

test("Encodes Base32 correctly", () => {
  const data = new TextEncoder().encode("foo");

  assert.equal(
    encodeBase32(data),
    "MZXW6",
  );
});

test("Imports Google migration with batch information", () => {
  const result = parseImport(migrationUri());

  assert.equal(result.accounts.length, 1);
  assert.equal(result.skipped, 1);

  assert.deepEqual(result.batch, {
    size: 2,
    index: 1,
  });

  assert.equal(
    result.accounts[0].secret,
    encodeBase32(
      new TextEncoder().encode("Hello!"),
    ),
  );
});

test("Rejects unsupported migration version", () => {
  assert.throws(() =>
    parseImport(migrationUri(2)),
  );
});

test("Detects duplicate accounts", () => {
  const account = parseImport(URI).accounts[0];

  const result = prepareImport(
    [account],
    [
      account,
      { ...account, issuer: "Duplicate" },
      { ...account, secret: "MZXW6" },
      {
        ...account,
        issuer: "ToolNet",
        secret: "MZXW6",
      },
    ],
  );

  assert.equal(result.duplicates, 3);
  assert.equal(result.accepted.length, 1);
});

test("Rejects malformed migration payload", () => {
  assert.throws(() =>
    parseImport(
      "otpauth-migration://offline?data=gA%3D%3D",
    ),
  );
});
