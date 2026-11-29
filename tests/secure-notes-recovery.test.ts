import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createItem, updateItem, deleteItem, toggleFavorite } from "../src/core/vault/operations/operations";
import { validateVaultData, validateVaultItem } from "../src/core/vault/validation/validate";
import { createVaultController } from "../src/core/vault/controller";
import { migrateVaultData, downgradeToV1, resolveStoredData } from "../src/core/vault/migrations/migrate";
import type { SecureNoteItem, RecoveryCodesItem, VaultDataV2, PasswordItem, TotpItem } from "../src/core/vault/schema/types";
import { MAX_CONTENT_BYTES, MAX_RECOVERY_CODES } from "../src/core/vault/schema/limits";
import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import { rekeyVault } from "../src/core/crypto/rekey";
import { createBackup, parseBackup } from "../src/core/backup/format";
import { mergeBackupData } from "../src/core/backup/merge";
import { validateSnapshot } from "../src/core/storage/offline-snapshot";
import { generateTotp } from "../src/modules/authenticator/totp";
import { deriveVaultKeyMaterial } from "../src/core/crypto/key-derivation";
import { fromBase64, toBase64 } from "../src/core/crypto/encoding";
import { decryptVault } from "../src/core/crypto/encryption";
import { wrapVaultKey, unwrapVaultKey, toBase64Url } from "../src/core/webauthn/prf-crypto";
import { MarkdownPreview } from "../src/modules/secure-notes/components/markdown-preview";
import { SecureNoteDetail } from "../src/modules/secure-notes/components/secure-note-detail";
import { RecoveryDetail } from "../src/modules/recovery-codes/components/recovery-detail";
import { safeMarkdownUrl } from "../src/modules/secure-notes/utils/markdown-policy";
import { searchSecureNotes } from "../src/modules/secure-notes/utils/secure-note-search";
import { copyPlaintext, downloadPlaintext, validateExportFilename } from "../src/modules/secure-notes/utils/secure-note-export";
import { searchRecoveryCodes } from "../src/modules/recovery-codes/utils/recovery-search";
import { recoveryExportText } from "../src/modules/recovery-codes/utils/recovery-export";
import { newRecoveryEntries, recoveryEntries, markRecoveryCode, validateRecoveryCodes } from "../src/modules/recovery-codes/utils/recovery-validation";
import { parseRecoveryLines, readRecoveryFile } from "../src/modules/recovery-codes/utils/recovery-parser";
import { recoveryStatus, nextUnusedCode } from "../src/modules/recovery-codes/utils/recovery-status";
import { DEFAULT_ITEM_FILTERS } from "../src/components/vault/item-filters";
import { toPrivateInput } from "../src/components/vault/use-private-manager";

const metadata = { title: "Synthetic Group", category: "Development", project: "Synthetic project", tags: ["test"], favorite: false, createdAt: 10, updatedAt: 20 };
const content = "  Ghi chú giả lập 🔐\n\tindent  \n\nUnicode Tiếng Việt\n";
const note: SecureNoteItem = { ...metadata, id: "note", type: "secure_note", content, format: "markdown", pinned: false };
const recovery: RecoveryCodesItem = { ...metadata, id: "recovery", type: "recovery_codes", service: "GitHub", provider: "GitHub", account: "synthetic", username: "synthetic-user", email: "synthetic@example.invalid", notes: "Synthetic note", codes: newRecoveryEntries(["FAKE-AbC-1234", "  FAKE·Unicode-5678  ", "FAKE-XYZ-9876", "FAKE-abc-2345"]), passwordId: "password", totpId: "totp", generatedAt: "2026-11-01" };
const totp: TotpItem = { id: "totp", type: "totp", issuer: "Synthetic", account: "synthetic@example.invalid", secret: "JBSWY3DPEHPK3PXP", category: "Testing", favorite: false, algorithm: "SHA-1", digits: 6, period: 30, createdAt: 1, updatedAt: 1 };
const password: PasswordItem = { ...metadata, id: "password", type: "password", serviceName: "GitHub", websiteUrl: "", username: "synthetic", email: "", password: "SYNTHETIC-PASSWORD", notes: "", totpId: totp.id };
const mixed = (): VaultDataV2 => ({ version: 2, items: [totp, password, note, recovery] });
const noop = () => {};
const renderMarkdown = (text: string) => renderToStaticMarkup(createElement(MarkdownPreview, { content: text, canUse: () => true }));

test("Notes and recovery CRUD preserve unrelated items and exact Unicode/whitespace", () => {
  let data = mixed();
  for (const item of [note, recovery]) {
    data = createItem(data, toPrivateInput(item));
    const created = data.items.at(-1)!;
    assert.notEqual(created.id, item.id);
    const changed = updateItem(data, created.id, { title: "Edited" }, 30);
    assert.equal(changed.items.at(-1)!.title, "Edited");
    data = deleteItem(changed, created.id);
  }
  assert.deepEqual(data, mixed());
  assert.equal((data.items[2] as SecureNoteItem).content, content);
});

test("Favorite and pin updates preserve note bytes and recovery usage", () => {
  const updated = updateItem(toggleFavorite(mixed(), note.id, 30), note.id, { pinned: true }, 40);
  assert.equal((updated.items[2] as SecureNoteItem).content, content);
  assert.equal((updated.items[2] as SecureNoteItem).pinned, true);
  assert.equal(updated.items[2].favorite, true);
  assert.deepEqual(updated.items[3], recovery);
});

test("Legacy note and recovery schemas still validate; blank note is supported", () => {
  validateVaultItem({ ...note, format: undefined, pinned: undefined });
  validateVaultItem({ ...note, content: "" });
  validateVaultItem({ ...recovery, codes: [{ code: "FAKE-legacy-1234", used: false }] });
});

test("Note size is checked by UTF-8 bytes with no truncation", () => {
  validateVaultItem({ ...note, content: "x".repeat(MAX_CONTENT_BYTES) });
  assert.throws(() => validateVaultItem({ ...note, content: "🔐".repeat(MAX_CONTENT_BYTES / 4 + 1) }));
  assert.throws(() => validateVaultItem({ ...note, format: "html" }));
  assert.throws(() => validateVaultItem({ ...note, pinned: "yes" }));
});

test("Notes search metadata only and honor category/project/favorite filters", () => {
  assert.equal(searchSecureNotes([note], { ...DEFAULT_ITEM_FILTERS, query: "Unicode Tiếng Việt" }).length, 0);
  assert.equal(searchSecureNotes([note], { ...DEFAULT_ITEM_FILTERS, query: "test", category: note.category, project: note.project }).length, 1);
  assert.equal(searchSecureNotes([note], { ...DEFAULT_ITEM_FILTERS, favorite: true }).length, 0);
  assert.equal(searchSecureNotes([note], { ...DEFAULT_ITEM_FILTERS, category: "Other" }).length, 0);
});

test("Pinned notes precede other notes for all supported sort modes", () => {
  const pinned = { ...note, id: "pinned", title: "ZZZ", pinned: true, updatedAt: 0 };
  for (const sort of ["name", "created", "updated", "favorite", "pinned"]) {
    assert.equal(searchSecureNotes([note, pinned], { ...DEFAULT_ITEM_FILTERS, sort })[0].id, "pinned");
  }
  assert.equal(searchSecureNotes([note, { ...note, id: "a", title: "AAA" }], { ...DEFAULT_ITEM_FILTERS, sort: "name" })[0].id, "a");
});

test("Markdown renders headings/emphasis/lists/checklists/tables/links locally", () => {
  const html = renderMarkdown("# Heading\n\n**Bold** and *italic* `inline`\n\n- bullet\n- [x] done\n\n1. first\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n[link](https://example.invalid/path)");
  for (const tag of ["h1", "strong", "em", "code", "ul", "ol", "input", "table", "a"]) assert.ok(html.includes(`<${tag}`), tag);
  assert.match(html, /disabled=""/);
  assert.match(html, /noopener noreferrer nofollow/);
});

test("Markdown drops raw HTML, external images, embedded resources and scripts", () => {
  const html = renderMarkdown('<script>alert(1)</script>\n\n<iframe src="https://evil.invalid"></iframe>\n\n<img src="https://evil.invalid/tracker" onerror="alert(1)">\n\n![track](https://evil.invalid/pixel)\n\n<video src="https://evil.invalid/video"></video>');
  assert.doesNotMatch(html, /<(?:script|iframe|img|video|object|embed|link|style)\b/i);
  assert.doesNotMatch(html, /src=|onerror=|evil\.invalid/);
});

for (const url of ["javascript:alert(1)", "data:text/html,test", "vbscript:msgbox(1)", "file:///etc/passwd", "//evil.invalid", "/api/vault", "https://user:pass@example.invalid", "java\nscript:alert(1)", "https://example.invalid/has space"]) {
  test(`Markdown URL policy rejects ${JSON.stringify(url)}`, () => assert.equal(safeMarkdownUrl(url), undefined));
}

test("Markdown encoded dangerous links cannot become active anchors", () => {
  for (const source of ["[x](javascript:alert%281%29)", "[x](jav&#x61;script:alert%281%29)", "[x](data:text/html;base64,abcd)", "<javascript:alert(1)>"]) {
    assert.doesNotMatch(renderMarkdown(source), /href="(?:javascript|data|vbscript):/i);
  }
});

test("All requested fenced code languages render escaped with per-block copy controls", () => {
  for (const language of ["bash", "python", "javascript", "typescript", "json", "yaml", "sql", "dockerfile", "nginx", "plaintext"]) {
    const html = renderMarkdown(`\`\`\`${language}\n  <script>synthetic</script>\n\`\`\``);
    assert.ok(html.includes(`language-${language}`));
    assert.ok(html.includes("Sao chép code block"));
    assert.match(html, /&lt;script&gt;/);
    assert.doesNotMatch(html, /<script>/);
  }
});

test("Note and recovery details initially render masks, never secret content", () => {
  const html = renderToStaticMarkup(createElement(SecureNoteDetail, { item: note, busy: false, canUse: () => true, onClose: noop, onEdit: noop, onDelete: noop, onDuplicate: noop, onFavorite: noop, onPin: noop }));
  assert.ok(html.includes("••••••••••••"));
  assert.equal(html.includes("Unicode Tiếng Việt"), false);
  const recoveryHtml = renderToStaticMarkup(createElement(RecoveryDetail, { item: recovery, busy: false, canUse: () => true, onClose: noop, onEdit: noop, onDelete: noop, onDuplicate: noop, onFavorite: noop, onSaveCodes: async () => true, onOpenPassword: noop, onOpenAuthenticator: noop }));
  for (const entry of recovery.codes) assert.equal(recoveryHtml.includes(entry.code), false);
  assert.ok(recoveryHtml.includes("Liên kết Password không còn tồn tại"));
  assert.ok(recoveryHtml.includes("Liên kết Authenticator không còn tồn tại"));
});

test("Filename validation rejects traversal, control bytes, reserved devices and wrong extensions", () => {
  for (const name of ["../note.txt", "/note.txt", "a\\b.txt", "a:b.txt", "nul.txt", "note\u0000.txt", "note\n.txt", " note.txt", "note.md"]) assert.throws(() => validateExportFilename(name, "txt"));
  assert.equal(validateExportFilename("Ghi chú bảo mật.md", "md"), "Ghi chú bảo mật.md");
});

test("Copy/export require an active session and explicit confirmation including a recheck", async () => {
  let confirmations = 0;
  const confirm = () => { confirmations += 1; return true; };
  assert.equal(await copyPlaintext(content, () => false, confirm), false);
  assert.equal(downloadPlaintext(content, "note.txt", "txt", () => false, confirm), false);
  assert.equal(confirmations, 0);
  assert.equal(await copyPlaintext(content, () => true, () => false), false);
  assert.equal(downloadPlaintext(content, "note.txt", "txt", () => true, () => false), false);
  let open = true;
  assert.equal(await copyPlaintext(content, () => open, () => { open = false; return true; }), false);
});

test("Confirmed download uses only a client Blob, validated filename and revokes its Object URL", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  let blob: Blob | undefined;
  let clicked = false;
  let revoked = "";
  let timer = 0;
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { setTimeout(callback: () => void, delay: number) { timer = delay; callback(); return 1; } } });
    Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement(name: string) {
      assert.equal(name, "a");
      return { href: "", download: "", click() { clicked = true; } };
    } } });
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: (input: Blob) => { blob = input; return "blob:synthetic-export"; } });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: (url: string) => { revoked = url; } });
    let confirmations = 0;
    assert.equal(downloadPlaintext(content, "note.md", "md", () => true, () => { confirmations++; return true; }), true);
    assert.equal(confirmations, 1);
    assert.equal(clicked, true);
    assert.equal(blob?.type, "text/plain;charset=utf-8");
    assert.equal(timer, 1000);
    assert.equal(revoked, "blob:synthetic-export");
    return blob!.text().then((downloaded) => assert.equal(downloaded, content));
  } finally {
    for (const [target, key, descriptor] of [[globalThis, "window", originalWindow], [globalThis, "document", originalDocument], [URL, "createObjectURL", originalCreate], [URL, "revokeObjectURL", originalRevoke]] as const) {
      if (descriptor) Object.defineProperty(target, key, descriptor);
      else Reflect.deleteProperty(target, key);
    }
  }
});

test("Bulk parser preserves exact codes and flags duplicate/headings for preview", () => {
  const lines = parseRecoveryLines("Recovery codes for Synthetic account\r\nFAKE-AbC-1234\r\nFAKE-AbC-1234\r\n  FAKE·Unicode-5678  \r\n\nPlease keep these safely\n");
  assert.equal(lines.length, 5);
  assert.equal(lines[0].candidate, false);
  assert.equal(lines[1].candidate, true);
  assert.equal(lines[2].duplicate, true);
  assert.equal(lines[3].text, "  FAKE·Unicode-5678  ");
  assert.equal(lines[3].candidate, false);
  assert.equal(lines[4].candidate, false);
  assert.equal(new Set(lines.map((line) => line.id)).size, lines.length);
});

test("Recovery code validation detects exact duplicates without changing case or punctuation", () => {
  const codes = ["FAKE-AbC-1234", "fake-AbC-1234", "  FAKE 1234  ", "🔐-Giả-lập-5678"];
  assert.deepEqual(newRecoveryEntries(codes).map((entry) => entry.code), codes);
  assert.throws(() => validateRecoveryCodes([codes[0], codes[0]]));
  assert.throws(() => validateRecoveryCodes([" "]));
  assert.throws(() => validateRecoveryCodes(["x\ny"]));
  assert.throws(() => validateRecoveryCodes(["🔐".repeat(129)]));
  assert.throws(() => validateRecoveryCodes(Array.from({ length: MAX_RECOVERY_CODES + 1 }, (_, i) => `FAKE-${i}`)));
});

test("File import validates UTF-8/extension/size and reads exclusively from the local file", async () => {
  const file = new File([new TextEncoder().encode("\ufeffFAKE-AbC-1234\r\nFAKE-XyZ-5678")], "synthetic.txt");
  const lines = await readRecoveryFile(file, () => true);
  assert.deepEqual(lines?.map((line) => line.text), ["FAKE-AbC-1234", "FAKE-XyZ-5678"]);
  await assert.rejects(readRecoveryFile(new File([new Uint8Array([0xff])], "synthetic.txt"), () => true), /UTF-8/);
  await assert.rejects(readRecoveryFile(new File(["x"], "synthetic.csv"), () => true));
  await assert.rejects(readRecoveryFile(new File(["x".repeat(MAX_CONTENT_BYTES + 1)], "synthetic.txt"), () => true));
});

test("File read is cancelled when the vault locks during an asynchronous read", async () => {
  let open = true;
  const file = new File(["FAKE-1234"], "synthetic.txt");
  const read = file.arrayBuffer.bind(file);
  file.arrayBuffer = async () => { const buffer = await read(); open = false; return buffer; };
  assert.equal(await readRecoveryFile(file, () => open), null);
});

test("New and legacy recovery entry IDs are stable across usage changes and reordering", () => {
  const legacy = { ...recovery, codes: [{ code: "FAKE-Legacy-1234", used: false }, { code: "FAKE-Legacy-5678", used: true }] };
  const first = recoveryEntries(legacy);
  const reordered = recoveryEntries({ ...legacy, codes: [...legacy.codes].reverse() });
  assert.equal(first[0].id, reordered[1].id);
  assert.equal(first[0].createdAt, recovery.createdAt);
  assert.deepEqual(legacy.codes[0], { code: "FAKE-Legacy-1234", used: false });
  validateVaultItem({ ...legacy, codes: first });
});

test("Legacy long entries remain readable after stable ID materialization", () => {
  const legacy = { ...recovery, codes: [{ code: "FAKE-" + "x".repeat(600), used: false }] };
  validateVaultItem(legacy);
  validateVaultItem({ ...legacy, codes: recoveryEntries(legacy) });
});

test("Mark used/unused changes only selected stable ID and usage timestamp", () => {
  const entries = recoveryEntries(recovery);
  const used = markRecoveryCode(entries, entries[1].id, true, 12345);
  assert.equal(used[1].usedAt, 12345);
  assert.equal(used[1].used, true);
  assert.equal(used[1].code, entries[1].code);
  assert.deepEqual(used[0], entries[0]);
  const undone = markRecoveryCode(used, used[1].id, false);
  assert.equal(undone[1].usedAt, undefined);
  assert.equal(undone[1].id, entries[1].id);
  assert.deepEqual(entries, recoveryEntries(recovery));
});

test("Recovery validation rejects duplicate IDs, wrong usage dates and oversized new entries", () => {
  const entry = recoveryEntries(recovery)[0];
  for (const codes of [
    [entry, { ...entry, code: "FAKE-Different-5678" }],
    [{ ...entry, code: "x".repeat(513) }],
    [{ ...entry, used: false, usedAt: 100 }],
    [{ ...entry, used: true, usedAt: -1 }],
    [{ ...entry, createdAt: undefined }],
  ]) assert.throws(() => validateVaultItem({ ...recovery, codes }));
  assert.throws(() => validateVaultItem({ ...recovery, generatedAt: "invalid-date" }));
});

test("Remaining counts distinguish enough/low/empty without deleting used codes", () => {
  assert.equal(recoveryStatus(recovery.codes).level, "enough");
  const used = recovery.codes.map((entry, i) => ({ ...entry, used: i > 0 }));
  assert.deepEqual(recoveryStatus(used), { total: 4, used: 3, remaining: 1, level: "low", label: "Còn ít mã" });
  assert.equal(nextUnusedCode(used)?.code, recovery.codes[0].code);
  const allUsed = used.map((entry) => ({ ...entry, used: true }));
  assert.equal(recoveryStatus(allUsed).level, "empty");
  assert.equal(nextUnusedCode(allUsed), undefined);
});

test("Recovery search excludes codes/notes and includes provider/account/username/email/tags", () => {
  for (const query of [recovery.codes[0].code, recovery.notes]) assert.equal(searchRecoveryCodes([recovery], { ...DEFAULT_ITEM_FILTERS, query }).length, 0);
  for (const query of ["github", "synthetic-user", "synthetic@example.invalid", "test"]) assert.equal(searchRecoveryCodes([recovery], { ...DEFAULT_ITEM_FILTERS, query }).length, 1);
  assert.equal(searchRecoveryCodes([recovery], { ...DEFAULT_ITEM_FILTERS, provider: "Other" }).length, 0);
  assert.equal(searchRecoveryCodes([recovery], { ...DEFAULT_ITEM_FILTERS, status: "low" }).length, 0);
  assert.equal(searchRecoveryCodes([recovery], { ...DEFAULT_ITEM_FILTERS, status: "enough", category: recovery.category, project: recovery.project }).length, 1);
});

test("Recovery plaintext exports preserve formatting and never modify Used", () => {
  const codes = recovery.codes.map((entry, i) => ({ ...entry, used: i === 1 }));
  const before = structuredClone(codes);
  assert.equal(recoveryExportText(codes), codes.map((entry) => entry.code).join("\n"));
  assert.equal(recoveryExportText(codes, true), [codes[0], codes[2], codes[3]].map((entry) => entry.code).join("\n"));
  assert.deepEqual(codes, before);
});

test("Replacing a code set commits atomically; rejected revisions preserve all old codes/links", async () => {
  let data = mixed();
  let accept = false;
  const controller = createVaultController({ read: () => data, canUse: () => true, isBusy: () => false, migrateToV2: async () => true, write: async (next) => { if (!accept) return false; data = next as VaultDataV2; return true; } });
  const codes = newRecoveryEntries(["FAKE-New-1234", "FAKE-New-5678"]);
  assert.equal(await controller.updateItem(recovery.id, { codes }), false);
  assert.deepEqual(data, mixed());
  accept = true;
  assert.equal(await controller.updateItem(recovery.id, { codes }), true);
  const replaced = data.items[3] as RecoveryCodesItem;
  assert.deepEqual(replaced.codes, codes);
  assert.equal(replaced.passwordId, password.id);
  assert.equal(replaced.totpId, totp.id);
  assert.deepEqual(data.items.slice(0, 3), mixed().items.slice(0, 3));
});

test("Locked or busy controller refuses note and recovery mutations", async () => {
  for (const locked of [true, false]) {
    let writes = 0;
    const controller = createVaultController({ read: mixed, canUse: () => !locked, isBusy: () => !locked, migrateToV2: async () => true, write: async () => { writes++; return true; } });
    for (const item of [note, recovery]) {
      assert.equal(await controller.createItem(toPrivateInput(item)), null);
      assert.equal(await controller.updateItem(item.id, { title: "changed" }), false);
      assert.equal(await controller.deleteItem(item.id), false);
      assert.equal(await controller.toggleFavorite(item.id), false);
    }
    assert.equal(writes, 0);
  }
});

test("Deleting linked password/TOTP keeps recovery group and dangling IDs safe", () => {
  const data = deleteItem(deleteItem(mixed(), password.id), totp.id);
  validateVaultData(data);
  assert.deepEqual(data.items.find((item) => item.id === recovery.id), recovery);
});

test("Backup merge refuses conflicting note content or Markdown interpretation", () => {
  for (const patch of [{ content: "Different synthetic note" }, { format: "plaintext" as const }]) {
    const result = mergeBackupData({ version: 2, items: [note] }, { version: 2, items: [{ ...note, id: "incoming", ...patch }] });
    assert.equal(result.conflicts, 1);
    assert.deepEqual(result.data.items, [note]);
  }
});

test("Recovery merge distinguishes code set, usage, notes and links without overwriting", () => {
  for (const patch of [
    { codes: newRecoveryEntries(["FAKE-Other-1234"]) },
    { codes: markRecoveryCode(recoveryEntries(recovery), recovery.codes[0].id!, true, 100) },
    { passwordId: "different-password" },
    { notes: "Different synthetic note" },
  ]) {
    const result = mergeBackupData({ version: 2, items: [recovery] }, { version: 2, items: [{ ...recovery, id: "incoming", ...patch }] });
    assert.equal(result.conflicts, 1);
    assert.deepEqual(result.data.items, [recovery]);
  }
});

test("Duplicate identity ignores recovery entry UUIDs but preserves original used status", () => {
  const incoming = { ...recovery, id: "incoming", codes: recovery.codes.map((entry) => ({ ...entry, id: crypto.randomUUID() })) };
  const result = mergeBackupData({ version: 2, items: [recovery] }, { version: 2, items: [incoming] });
  assert.equal(result.duplicates, 1);
  assert.deepEqual(result.data.items, [recovery]);
});

test("Mixed V2 backup merge adds notes/recovery, detects duplicate IDs, and never downgrades", () => {
  const result = mergeBackupData({ version: 2, items: [totp, password] }, mixed());
  assert.equal(result.added, 2);
  assert.equal(result.duplicates, 2);
  assert.equal(downgradeToV1(result.data as VaultDataV2), null);
  assert.throws(() => resolveStoredData(result.data as VaultDataV2, 1));
  assert.throws(() => validateVaultData({ version: 2, items: [note, { ...recovery, id: note.id }] }));
  assert.deepEqual(migrateVaultData({ version: 1, items: [totp] }), { version: 2, items: [totp] });
});

test("Encrypted V1/V2 backup, rotation and V2 offline snapshot preserve notes/codes/TOTP", async () => {
  const master = "Synthetic-Notes-Recovery-Password-2026!";
  const created = await createVault(master);
  const data = mixed();
  const envelope = await sealVault(created.session, data);
  const prfOutput = crypto.getRandomValues(new Uint8Array(32));
  const prfSalt = crypto.getRandomValues(new Uint8Array(32));
  const credentialId = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const rawKey = await deriveVaultKeyMaterial(master, fromBase64(created.session.salt));
  const wrapped = await wrapVaultKey({ prfOutput, prfSalt, credentialId, kdfSalt: created.session.salt, rawKey });
  rawKey.fill(0);
  const unwrapped = await unwrapVaultKey({ version: 1, credentialId, prfSalt: toBase64Url(prfSalt), kdfSalt: created.session.salt, ...wrapped, createdAt: 1 }, prfOutput);
  const quickKey = await crypto.subtle.importKey("raw", new Uint8Array(unwrapped), { name: "AES-GCM" }, false, ["decrypt"]);
  unwrapped.fill(0);
  assert.deepEqual(await decryptVault(quickKey, envelope), data);
  assert.ok(toBase64(prfOutput).length > 0);
  const serialized = JSON.stringify(createBackup(envelope));
  for (const secret of [note.content, recovery.codes[0].code, recovery.email!, recovery.title]) assert.equal(serialized.includes(secret), false);
  assert.deepEqual((await unlockVault(master, parseBackup(serialized).envelope)).data, data);
  const v1Envelope = await sealVault(created.session, { version: 1, items: [totp] });
  const v1Reopened = await unlockVault(master, parseBackup(JSON.stringify(createBackup(v1Envelope))).envelope);
  validateVaultData(v1Reopened.data);
  assert.equal(v1Reopened.data.version, 1);
  const rotated = await rekeyVault(data, "Synthetic-New-Notes-Recovery-Password-2026!");
  assert.deepEqual((await unlockVault("Synthetic-New-Notes-Recovery-Password-2026!", rotated.envelope)).data, data);
  validateSnapshot({ version: 1, savedAt: 10, vault: { id: "primary", revision: 3, updatedAt: 10, envelope } });
  const reopened = await unlockVault(master, envelope);
  validateVaultData(reopened.data);
  const reopenedTotp = reopened.data.items.find((item) => item.type === "totp") as TotpItem;
  assert.equal((await generateTotp(reopenedTotp, 30000)).code, (await generateTotp(totp, 30000)).code);
});
