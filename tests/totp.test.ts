import test from "node:test";
import assert from "node:assert/strict";

import {
  generateTotp,
} from "../src/modules/authenticator/totp";

const SECRET =
  "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

const OPTIONS = {
  secret: SECRET,
  algorithm: "SHA-1",
  digits: 8,
  period: 30,
} as const;

test(
  "RFC 6238 SHA-1 test vectors",
  async () => {
    const vectors = [
      [59, "94287082"],
      [1111111109, "07081804"],
      [1111111111, "14050471"],
      [1234567890, "89005924"],
      [2000000000, "69279037"],
      [20000000000, "65353130"],
    ] as const;

    for (const [timestamp, expected] of vectors) {
      const result = await generateTotp(
        OPTIONS,
        timestamp * 1000,
      );

      assert.equal(
        result.code,
        expected,
      );
    }
  },
);

test(
  "Generates six-digit OTP",
  async () => {
    const result = await generateTotp(
      {
        ...OPTIONS,
        digits: 6,
      },
      59000,
    );

    assert.equal(
      result.code,
      "287082",
    );

    assert.equal(
      result.remaining,
      1,
    );
  },
);

test(
  "OTP changes at the period boundary",
  async () => {
    const before = await generateTotp(
      OPTIONS,
      59000,
    );

    const after = await generateTotp(
      OPTIONS,
      60000,
    );

    assert.notEqual(
      before.code,
      after.code,
    );

    assert.equal(after.remaining, 30);
  },
);

test(
  "Rejects invalid Secret Key",
  async () => {
    await assert.rejects(
      generateTotp({
        ...OPTIONS,
        secret: "INVALID!KEY",
      }),
    );
  },
);
