import test from "node:test";
import assert from "node:assert/strict";

import {
  parseWriteRequest,
  validateSyncEnvelope,
} from "../src/core/sync/protocol";

const envelope = {
  version: 1,
  algorithm: "AES-256-GCM",

  kdf: {
    algorithm: "argon2id",
    salt: "AAAAAAAAAAAAAAAAAAAAAA==",
    memory: 65536,
    iterations: 3,
    parallelism: 1,
  },

  iv: "AAAAAAAAAAAAAAAA",
  ciphertext: "AAAAAAAAAAAAAAAAAAAAAAAA",
};

test("Accepts valid sync request", () => {
  const result = parseWriteRequest({
    expectedRevision: 0,
    envelope,
  });

  assert.equal(
    result.expectedRevision,
    0,
  );
});

test("Rejects negative revision", () => {
  assert.throws(() =>
    parseWriteRequest({
      expectedRevision: -1,
      envelope,
    }),
  );
});

test("Rejects non-integer revision", () => {
  assert.throws(() =>
    parseWriteRequest({
      expectedRevision: 1.5,
      envelope,
    }),
  );
});

test("Rejects additional plaintext fields", () => {
  assert.throws(() =>
    parseWriteRequest({
      expectedRevision: 0,
      envelope,
      password: "test-password",
    }),
  );
});

test("Rejects extra envelope fields", () => {
  assert.throws(() =>
    validateSyncEnvelope({
      ...envelope,
      secret: "test-secret",
    }),
  );
});

test("Rejects unexpected KDF fields", () => {
  assert.throws(() =>
    validateSyncEnvelope({
      ...envelope,

      kdf: {
        ...envelope.kdf,
        password: "test-password",
      },
    }),
  );
});

test("Rejects invalid ciphertext encoding", () => {
  assert.throws(() =>
    validateSyncEnvelope({
      ...envelope,
      ciphertext: "!".repeat(24),
    }),
  );
});

test("Rejects unsupported encryption version", () => {
  assert.throws(() =>
    validateSyncEnvelope({
      ...envelope,
      version: 2,
    }),
  );
});
