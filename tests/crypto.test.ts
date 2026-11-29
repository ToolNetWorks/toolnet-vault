import test from "node:test";
import assert from "node:assert/strict";

import {
  createVault,
  unlockVault,
  sealVault,
} from "../src/core/crypto/master-key";

import {
  decryptVault,
} from "../src/core/crypto/encryption";

const PASSWORD =
  "ToolNet-Test-Password-Only-2026";

test(
  "Vault encrypts and decrypts correctly",
  async () => {
    const { envelope } =
      await createVault(PASSWORD);

    const unlocked = await unlockVault(
      PASSWORD,
      envelope,
    );

    assert.deepEqual(unlocked.data, {
      version: 1,
      items: [],
    });

    assert.equal(
      unlocked.key.extractable,
      false,
    );
  },
);

test(
  "Rejects incorrect Master Password",
  async () => {
    const { envelope } =
      await createVault(PASSWORD);

    await assert.rejects(
      unlockVault(
        "Incorrect-Test-Password",
        envelope,
      ),
    );
  },
);

test(
  "Uses a different IV for every encryption",
  async () => {
    const { envelope, session } =
      await createVault(PASSWORD);

    const updated = await sealVault(
      session,
      session.data,
    );

    assert.notEqual(
      envelope.iv,
      updated.iv,
    );

    assert.notEqual(
      envelope.ciphertext,
      updated.ciphertext,
    );
  },
);

test(
  "Sensitive data is not stored as plaintext",
  async () => {
    const { session } =
      await createVault(PASSWORD);

    const data = {
      version: 1,
      items: [
        {
          secret: "FAKE_SECRET_TEST_ONLY",
        },
      ],
    };

    const envelope = await sealVault(
      session,
      data,
    );

    assert.equal(
      JSON.stringify(envelope).includes(
        "FAKE_SECRET_TEST_ONLY",
      ),
      false,
    );

    const decrypted = await decryptVault(
      session.key,
      envelope,
    );

    assert.deepEqual(decrypted, data);
  },
);

test(
  "Rejects tampered ciphertext",
  async () => {
    const { envelope, session } =
      await createVault(PASSWORD);

    const first =
      envelope.ciphertext[0] === "A"
        ? "B"
        : "A";

    const tampered = {
      ...envelope,

      ciphertext:
        first +
        envelope.ciphertext.slice(1),
    };

    await assert.rejects(
      decryptVault(
        session.key,
        tampered,
      ),
    );
  },
);

test(
  "Rejects weak Master Password",
  async () => {
    await assert.rejects(
      createVault("123456"),
    );
  },
);
