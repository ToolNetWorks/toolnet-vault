import test from "node:test";
import assert from "node:assert/strict";
import { copyCredential } from "../src/components/vault/copy-credential";

test("credential copying preserves exact bytes and suppresses success across a session change", async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  let usable = true;
  let generation = 1;
  let written = "";
  let finish: () => void = () => {};
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText: (value: string) => { written = value; return new Promise<void>((resolve) => { finish = resolve; }); } } } });
  try {
    const exact = "  synthetic·secret\n$'\\\"  ";
    const pending = copyCredential(exact, () => usable, () => generation);
    assert.equal(written, exact);
    generation++;
    finish();
    assert.equal(await pending, false);
    usable = false;
    written = "";
    assert.equal(await copyCredential(exact, () => usable, () => generation), false);
    assert.equal(written, "");
  } finally {
    if (previous) Object.defineProperty(globalThis, "navigator", previous);
    else Reflect.deleteProperty(globalThis, "navigator");
  }
});
