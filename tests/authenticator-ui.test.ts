import test from "node:test";
import assert from "node:assert/strict";
import { copyCurrentOtp } from "../src/modules/authenticator/utils/copy-otp";
import { authenticatorProvider, filterAuthenticators, formatOtp, otpStep } from "../src/modules/authenticator/utils/presentation";
import { collectAuthenticatorBatch, previewAuthenticatorImport } from "../src/modules/authenticator/import/deduplicate";
import { generateTotp } from "../src/modules/authenticator/totp";
import { encodeBase32 } from "../src/modules/authenticator/import/base32-encoder";
import type { TotpItem, VaultDataV3 } from "../src/core/vault/schema/types";
import { getOtpClock, subscribeOtpClock } from "../src/modules/authenticator/utils/otp-clock";

const options = { secret: "JBSWY3DPEHPK3PXP", algorithm: "SHA-1", digits: 6, period: 30 } as const;
const account: TotpItem = { ...options, id: "otp", type: "totp", issuer: "GitHub", account: "fixture@example.test", category: "Work", tags: ["team"], favorite: true, createdAt: 1, updatedAt: 1 };
const data: VaultDataV3 = { version: 3, items: [account, { ...account, id: "other", issuer: "Neon Production", favorite: false }], projects: [], memberships: [{ itemId: "otp", projectId: "a" }, { itemId: "otp", projectId: "b" }], relationships: [], serviceMemberships: [{ itemId: "otp", groupId: "group" }] };
const guard = { canUse: () => true, generation: () => 1 };

test("OTP formatting retains six/eight digits, zeros and constant placeholders", () => {
  assert.equal(formatOtp("028193", 6), "028 193");
  assert.equal(formatOtp("02819304", 8), "0281 9304");
  assert.equal(formatOtp("", 8).length, 9);
  assert.equal(otpStep(59999, 60), 0); assert.equal(otpStep(60000, 60), 1);
});
test("Authenticator filters use metadata only and shared membership returns one item", () => {
  assert.equal(filterAuthenticators(data, options.secret).length, 0);
  assert.equal(filterAuthenticators(data, "628193").length, 0);
  assert.deepEqual(filterAuthenticators(data, "team", { projectId: "a", favorite: true, groupId: "group" }).map((item) => item.id), ["otp"]);
  assert.deepEqual(filterAuthenticators(data, "", { projectId: "b" }).map((item) => item.id), ["otp"]);
  assert.deepEqual(filterAuthenticators(data, "", { unassigned: true }).map((item) => item.id), ["other"]);
  assert.equal(filterAuthenticators(data, "", { provider: "Neon", category: "Work" }).length, 1);
});
test("Local provider recognition covers presets and common authenticator services", () => {
  for (const name of ["Google", "Microsoft", "GitHub", "GitLab", "Cloudflare", "Neon", "Turso", "Vercel", "Render", "Railway", "Northflank", "Telegram", "Facebook", "Instagram", "TikTok", "Discord", "OpenAI", "Hugging Face", "AWS", "DigitalOcean", "Docker", "Dropbox", "Custom Provider"]) assert.ok(authenticatorProvider(name).mark);
  assert.equal(authenticatorProvider("Neon Production").label, "Neon");
  assert.equal(authenticatorProvider("Google").mark, "G");
});
test("Import preview distinguishes duplicate credentials from identity conflicts without overwriting", () => {
  const incoming = [{ ...account }, { ...account, secret: "GEZDGNBVGY3TQOJQ" }, { ...account, issuer: "Other identity" }, { ...account, issuer: "New", secret: "GEZDGNBVGY3TQOJQ" }];
  assert.deepEqual(previewAuthenticatorImport([account], incoming).map((entry) => entry.status), ["duplicate", "conflict", "duplicate", "new"]);
  assert.equal(account.secret, options.secret);
});
test("Migration QR batches collect parts in any order and require every part before saving", () => {
  const first = { accounts: [{ ...account, issuer: "Batch A" }], skipped: 1, batch: { size: 3, index: 0 } };
  const third = { accounts: [{ ...account, issuer: "Batch C" }], skipped: 0, batch: { size: 3, index: 2 } };
  const second = { accounts: [{ ...account, issuer: "Batch B" }], skipped: 2, batch: { size: 3, index: 1 } };
  const partial = collectAuthenticatorBatch(null, third);
  assert.equal(partial.complete, false); assert.deepEqual(partial.accounts.map((item) => item.issuer), ["Batch C"]);
  const before = collectAuthenticatorBatch(partial.collection, first);
  assert.equal(before.complete, false); assert.deepEqual(before.accounts.map((item) => item.issuer), ["Batch A", "Batch C"]);
  const complete = collectAuthenticatorBatch(before.collection, second);
  assert.equal(complete.complete, true); assert.equal(complete.skipped, 3);
  assert.deepEqual(complete.accounts.map((item) => item.issuer), ["Batch A", "Batch B", "Batch C"]);
  const replaced = collectAuthenticatorBatch(complete.collection, { ...first, accounts: [{ ...account, issuer: "Retry A" }] });
  assert.equal(replaced.accounts[0].issuer, "Retry A");
  assert.equal(replaced.accounts.length, 3);
  assert.throws(() => collectAuthenticatorBatch(null, { ...first, batch: { size: 2, index: 2 } }));
});
test("Copy generates the live code and writes raw digits without spaces", async () => {
  let copied = "";
  assert.equal(await copyCurrentOtp(options, guard, { now: () => 59000, generate: generateTotp, write: async (value) => { copied = value; } }), "copied");
  assert.match(copied, /^\d{6}$/);
  assert.equal(copied, (await generateTotp(options, 59000)).code);
});
test("Copy retries a period boundary crossed during HMAC before any clipboard write", async () => {
  let now = 29999; let calls = 0; const writes: string[] = [];
  const result = await copyCurrentOtp(options, guard, { now: () => now, generate: async (value, at) => { calls++; const generated = await generateTotp(value, at); now = 30001; return generated; }, write: async (code) => { writes.push(code); } });
  assert.equal(result, "copied"); assert.equal(calls, 2); assert.deepEqual(writes, [(await generateTotp(options, 30001)).code]);
});
test("Copy reuses a current sample synchronously inside the gesture and refreshes expired samples", async () => {
  let writes = 0; let generations = 0;
  const dependencies = { now: () => 59000, generate: async (...args: Parameters<typeof generateTotp>) => { generations++; return generateTotp(...args); }, write: async () => { writes++; } };
  const pending = copyCurrentOtp(options, { ...guard, sample: { code: "123456", step: 1 } }, dependencies);
  assert.equal(writes, 1, "Clipboard access starts before yielding the event task");
  assert.equal(await pending, "copied"); assert.equal(generations, 0);
  await copyCurrentOtp(options, { ...guard, sample: { code: "123456", step: 0 } }, dependencies);
  assert.equal(generations, 1);
});
test("Copy replaces a code when its period expires during clipboard resolution", async () => {
  let now = 59999; const writes: string[] = [];
  const result = await copyCurrentOtp({ ...options, period: 60 }, guard, { now: () => now, generate: generateTotp, write: async (code) => { writes.push(code); now = 60001; } });
  assert.equal(result, "copied"); assert.equal(writes.length, 2); assert.notEqual(writes[0], writes[1]);
});
test("A lock or session generation change cancels pending copy before clipboard access", async () => {
  let generation = 1; let writes = 0;
  const result = await copyCurrentOtp(options, { canUse: () => true, generation: () => generation }, { now: () => 59000, generate: async (...args) => { generation++; return generateTotp(...args); }, write: async () => { writes++; } });
  assert.equal(result, "locked"); assert.equal(writes, 0);
  assert.equal(await copyCurrentOtp(options, { ...guard, canUse: () => false }), "locked");
});
test("Clipboard failure returns a real error and never reports success", async () => {
  assert.equal(await copyCurrentOtp(options, guard, { now: () => 59000, generate: generateTotp, write: async () => { throw new Error("permission denied"); } }), "clipboard-error");
});
test("A generation change during OS clipboard work suppresses success feedback", async () => {
  let generation = 1;
  assert.equal(await copyCurrentOtp(options, { canUse: () => true, generation: () => generation }, { now: () => 59000, generate: generateTotp, write: async () => { generation++; } }), "locked");
});
test("Rapidly changing system time cannot cause an unbounded copy retry", async () => {
  let now = 1; let count = 0;
  assert.equal(await copyCurrentOtp(options, guard, { now: () => now, generate: async (...args) => { count++; now += 30000; return generateTotp(...args); }, write: async () => { assert.fail("Expired codes must not be written"); } }), "expired");
  assert.equal(count, 3);
});
test("RFC 6238 SHA-256 and SHA-512 remain correct for eight digits", async () => {
  for (const [algorithm, size, expected] of [["SHA-256", 32, "46119246"], ["SHA-512", 64, "90693936"]] as const) {
    const ascii = "1234567890".repeat(7).slice(0, size);
    const secret = encodeBase32(new TextEncoder().encode(ascii));
    assert.equal((await generateTotp({ secret, algorithm, digits: 8, period: 30 }, 59000)).code, expected);
  }
});
test("One clock serves many consumers and clears on background/unsubscribe", () => {
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const document = Object.assign(new EventTarget(), { hidden: false });
  const window = new EventTarget();
  Object.defineProperty(globalThis, "document", { value: document, configurable: true });
  Object.defineProperty(globalThis, "window", { value: window, configurable: true });
  const stops: (() => void)[] = [];
  try {
    for (let index = 0; index < 500; index++) stops.push(subscribeOtpClock(() => {}));
    assert.ok(getOtpClock() > 0);
    document.hidden = true; document.dispatchEvent(new Event("visibilitychange")); assert.equal(getOtpClock(), 0);
    document.hidden = false; window.dispatchEvent(new Event("focus")); assert.ok(getOtpClock() > 0);
  } finally {
    stops.forEach((stop) => stop()); assert.equal(getOtpClock(), 0);
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument); else Reflect.deleteProperty(globalThis, "document");
    if (oldWindow) Object.defineProperty(globalThis, "window", oldWindow); else Reflect.deleteProperty(globalThis, "window");
  }
});
