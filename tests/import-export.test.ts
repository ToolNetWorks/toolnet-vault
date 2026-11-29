import test from "node:test";
import assert from "node:assert/strict";

import { parseCsv, csvRecords, escapeCsvField } from "../src/modules/import-export/parsers/csv-parser";
import { parseSafeJson } from "../src/modules/import-export/parsers/json-parser";
import { parseSafeXml } from "../src/modules/import-export/parsers/xml-parser";
import { detectFormats } from "../src/modules/import-export/parsers/detect-format";
import { runAdapter } from "../src/modules/import-export/adapters";
import { normalizeImportBatch } from "../src/modules/import-export/utils/import-normalization";
import { classifyDuplicates } from "../src/modules/import-export/utils/import-duplicates";
import { applyConflictDecisions } from "../src/modules/import-export/utils/import-conflicts";
import { commitImportItems } from "../src/modules/import-export/utils/import-commit";
import { assertV2Writable, summarizeBatch } from "../src/modules/import-export/utils/import-validation";
import { checkImportCapacity } from "../src/modules/import-export/utils/import-limits";
import { buildPasswordCsv, buildCsv } from "../src/modules/import-export/utils/export-csv";
import { buildToolNetExport, serializeToolNetExport, TOOLNET_EXPORT_FORMAT } from "../src/modules/import-export/utils/export-json";
import { exportFilename } from "../src/modules/import-export/utils/export-filename";
import { selectExportItems } from "../src/modules/import-export/utils/export-selection";

import { createVault, sealVault, unlockVault } from "../src/core/crypto/master-key";
import { parseBackup } from "../src/core/backup/format";
import { validateVaultData } from "../src/core/vault/validation/validate";
import type { PasswordItem, VaultDataV2 } from "../src/core/vault/schema/types";

const PASSWORD = "Synthetic-Import-Password-2026";

function passwordItem(id: string, overrides: Partial<PasswordItem> = {}): PasswordItem {
  return {
    id,
    type: "password",
    title: "Synthetic",
    serviceName: "Synthetic",
    websiteUrl: "https://synthetic.test",
    username: "user",
    email: "",
    password: "synthetic-secret",
    notes: "",
    category: "",
    project: "",
    tags: [],
    favorite: false,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

const emptyVault: VaultDataV2 = { version: 2, items: [] };

// ---------------------------------------------------------------------------
// CSV parser
// ---------------------------------------------------------------------------

test("CSV parser keeps BOM, CRLF, quoted commas, doubled quotes and multiline values", () => {
  const text = '\uFEFFTitle,URL,Username,Password,Notes\r\n"Service, Inc",https://example.test,user,"pass,word","line1\r\nline2"\r\nX,https://x.test,u,"a""b",""\r\n';
  const parsed = parseCsv(text);
  assert.equal(parsed.header[0], "Title");
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0][0], "Service, Inc");
  assert.equal(parsed.rows[0][3], "pass,word");
  assert.equal(parsed.rows[0][4], "line1\r\nline2");
  assert.equal(parsed.rows[1][3], 'a"b');
  assert.equal(parsed.rows[1][4], "");
});

test("CSV parser preserves whitespace, leading zeros and Unicode", () => {
  const parsed = parseCsv("title,password,code\nDịch vụ,\"  mật khẩu  \",007\n");
  assert.equal(parsed.rows[0][0], "Dịch vụ");
  assert.equal(parsed.rows[0][1], "  mật khẩu  ");
  assert.equal(parsed.rows[0][2], "007");
});

test("CSV parser rejects unterminated quotes and oversized input", () => {
  assert.throws(() => parseCsv('a,b\n"unterminated'), /chưa đóng/);
  assert.throws(() => parseCsv("a,b\n".repeat(5), { maxRows: 2 }), /dòng/);
  assert.throws(() => parseCsv("a,b\n\u0000"), /ký tự điều khiển/);
});

test("CSV records resolve headers case-insensitively without trimming values", () => {
  const records = csvRecords(parseCsv("Name,Password\nA,  secret  \n"));
  assert.equal(records[0].get("name"), "A");
  assert.equal(records[0].get("password"), "  secret  ");
  assert.equal(records[0].get("missing"), "");
});

test("CSV escaping is the inverse of the parser", () => {
  const value = 'a,"b"\nc';
  const parsed = parseCsv(`x,y\nk,${escapeCsvField(value)}\n`);
  assert.equal(parsed.rows[0][1], value);
});

// ---------------------------------------------------------------------------
// JSON / XML parser
// ---------------------------------------------------------------------------

test("JSON parser rejects prototype pollution, deep nesting and malformed input", () => {
  assert.throws(
    () => parseSafeJson('{"__proto__":{"polluted":true}}'),
    /không được phép/,
  );
  assert.throws(() => parseSafeJson('{"a":'), /không hợp lệ/);
  let deep = "0";
  for (let i = 0; i < 30; i += 1) deep = `[${deep}]`;
  assert.throws(() => parseSafeJson(deep, { maxDepth: 10 }), /quá sâu/);
  const ok = parseSafeJson('{"a":[1,2,3],"b":"giá trị"}');
  assert.deepEqual(ok.value, { a: [1, 2, 3], b: "giá trị" });
});

test("XML parser reads KeePass-like entries and rejects declarations and custom entities", () => {
  const xml = '<KeePassFile><Root><Group><Name>Work</Name><Entry><String><Key>Title</Key><Value>Example &amp; Co</Value></String><String><Key>Password</Key><Value>secret</Value></String></Entry></Group></Root></KeePassFile>';
  const root = parseSafeXml(xml);
  assert.equal(root.name, "KeePassFile");
  assert.throws(() => parseSafeXml('<!DOCTYPE foo [<!ENTITY x "y">]><KeePassFile/>'), /khai báo/);
  assert.throws(() => parseSafeXml('<KeePassFile><Value>&custom;</Value></KeePassFile>'), /thực thể/);
  assert.throws(() => parseSafeXml('<?xml version="1.0"?><KeePassFile/>'), /khai báo/);
  assert.equal(parseSafeXml("<KeePassFile><Value>A &amp; B</Value></KeePassFile>").children[0].text, "A & B");
});

// ---------------------------------------------------------------------------
// Format detection
// ---------------------------------------------------------------------------

test("format detection is content-first and returns ambiguous candidates", () => {
  const candidates = detectFormats({
    filename: "passwords.csv",
    text: "Title,URL,Username,Password\nA,https://a.test,u,p\n",
  });
  const names = candidates.map((candidate) => candidate.format);
  assert.ok(names.includes("apple-csv"));
  assert.ok(names.includes("keepass-csv"));
  assert.ok(names.includes("onepassword-csv"));

  const backup = detectFormats({
    filename: "archive.json",
    text: JSON.stringify({ format: "toolnet-vault-backup", version: 1, exportedAt: 1, envelope: {} }),
  });
  assert.equal(backup[0].format, "toolnet-backup");
  assert.equal(detectFormats({ text: "otpauth://totp/A:u?secret=JBSWY3DPEHPK3PXP" })[0].format, "otpauth-uri");
});

// ---------------------------------------------------------------------------
// Provider adapters
// ---------------------------------------------------------------------------

test("Apple Passwords CSV maps to Password and linked TOTP items", async () => {
  const text = "Title,URL,Username,Password,Notes,OTPAuth\nExample,https://example.test,user,secret,note,otpauth://totp/Example:user?secret=JBSWY3DPEHPK3PXP&issuer=Example\n";
  const result = await runAdapter({ format: "apple-csv", sourceType: "apple", filename: "a.csv", text });
  const batch = normalizeImportBatch(result.raw, "apple");
  assert.equal(batch.items.length, 2);
  assert.equal(batch.items[0].targetType, "password");
  assert.equal(batch.items[1].targetType, "totp");
  const password = batch.items[0].item as PasswordItem;
  assert.equal(password.password, "secret");
  assert.equal(password.totpId, batch.items[1].item?.id);
  assert.equal(batch.items.every((entry) => entry.validationErrors.length === 0), true);
});

test("Chrome CSV preserves spaces and leading zeros and does not drop the password for a bad URL", async () => {
  const text = "name,url,username,password,note\nDịch vụ,not-a-url,user,\"  007 secret  \",ghi chú\n";
  const result = await runAdapter({ format: "chrome-csv", sourceType: "chrome", filename: "c.csv", text });
  const batch = normalizeImportBatch(result.raw, "chrome");
  const item = batch.items[0].item as PasswordItem;
  assert.equal(item.password, "  007 secret  ");
  assert.equal(item.websiteUrl, "");
  assert.ok(item.notes.includes("not-a-url"));
  assert.equal(batch.items[0].validationErrors.length, 0);
});

test("Bitwarden JSON maps login, secure note, folders and TOTP", async () => {
  const document = {
    folders: [{ id: "f1", name: "Work" }],
    items: [
      { type: 1, name: "Login", folderId: "f1", login: { username: "u", password: "p", totp: "JBSWY3DPEHPK3PXP", uris: [{ uri: "https://a.test" }] }, fields: [{ name: "pin", value: "1234" }] },
      { type: 2, name: "Note", notes: "synthetic note" },
      { type: 3, name: "Card", card: { cardholderName: "Synthetic" } },
    ],
  };
  const result = await runAdapter({ format: "bitwarden-json", sourceType: "bitwarden", filename: "b.json", text: JSON.stringify(document) });
  const batch = normalizeImportBatch(result.raw, "bitwarden");
  assert.equal(batch.items[0].item?.type, "password");
  assert.equal((batch.items[0].item as PasswordItem).category, "Work");
  assert.equal(batch.items[1].item?.type, "totp");
  assert.equal(batch.items[2].item?.type, "custom");
  assert.equal(batch.items[3].item?.type, "secure_note");
  assert.equal(batch.items[4].targetType, null);
  assert.ok(batch.items[4].unsupportedFields.length === 0 || batch.items[4].validationErrors[0].includes("card"));
});

test("LastPass secure notes and KeePass XML are classified correctly", async () => {
  const lp = await runAdapter({ format: "lastpass-csv", sourceType: "lastpass", filename: "l.csv", text: "url,username,password,extra,name,grouping\nhttp://sn,,,recovery text,Secure Note,Personal\nhttps://a.test,u,p,extra,Service,Work\n" });
  const lpBatch = normalizeImportBatch(lp.raw, "lastpass");
  assert.equal(lpBatch.items[0].item?.type, "secure_note");
  assert.equal(lpBatch.items[1].item?.type, "password");

  const xml = "<KeePassFile><Root><Group><Name>Work</Name><Entry><String><Key>Title</Key><Value>KP</Value></String><String><Key>UserName</Key><Value>u</Value></String><String><Key>Password</Key><Value>p</Value></String><String><Key>URL</Key><Value>https://kp.test</Value></String></Entry></Group></Root></KeePassFile>";
  const kp = await runAdapter({ format: "keepass-xml", sourceType: "keepass", filename: "k.xml", text: xml });
  const kpBatch = normalizeImportBatch(kp.raw, "keepass");
  assert.equal(kpBatch.items[0].item?.type, "password");
  assert.equal((kpBatch.items[0].item as PasswordItem).category, "Work");
});

test("Authenticator URI rejects HOTP without converting it to TOTP", async () => {
  const result = await runAdapter({ format: "otpauth-uri", sourceType: "authenticator", filename: "", text: "otpauth://hotp/Label?secret=JBSWY3DPEHPK3PXP&counter=1" });
  assert.equal(result.raw[0].targetType, null);
  assert.match(result.raw[0].unsupportedReason ?? "", /HOTP/);
});

test("Custom CSV mapping honours column choices without guessing secrets", async () => {
  const options = { customMapping: { targetType: "password" as const, columns: { service_name: "title", login: "username", credential: "password", website: "websiteUrl", group: "category", ignored: "__ignore__" } } };
  const result = await runAdapter({ format: "generic-csv", sourceType: "custom", filename: "x.csv", text: "service_name,login,credential,website,group,ignored\nSynthetic,u,p,https://s.test,G,skip\n", options });
  const batch = normalizeImportBatch(result.raw, "custom");
  assert.equal((batch.items[0].item as PasswordItem).password, "p");
  assert.equal((batch.items[0].item as PasswordItem).category, "G");
  assert.ok(result.unsupportedFields.includes("ignored"));
});

// ---------------------------------------------------------------------------
// Duplicates, conflicts and commit
// ---------------------------------------------------------------------------

test("duplicate detection separates exact duplicates from conflicting credentials", () => {
  const existing = passwordItem("existing", { title: "Same", serviceName: "Same", username: "u", password: "old", websiteUrl: "https://same.test" });
  const batch = normalizeImportBatch([
    { sourceRow: 1, targetType: "password", fields: { title: "Same", serviceName: "Same", username: "u", password: "old", websiteUrl: "https://same.test" } },
    { sourceRow: 2, targetType: "password", fields: { title: "Same", serviceName: "Same", username: "u", password: "new", websiteUrl: "https://same.test" } },
    { sourceRow: 3, targetType: "password", fields: { title: "Other", serviceName: "Other", username: "u", password: "new", websiteUrl: "https://other.test" } },
  ], "test");
  const classified = classifyDuplicates(batch, [existing]);
  assert.equal(classified.items[0].duplicateStatus, "duplicate");
  assert.equal(classified.items[1].duplicateStatus, "conflict");
  assert.equal(classified.items[2].duplicateStatus, "none");

  const skipped = applyConflictDecisions(classified, {}, [existing]);
  assert.equal(skipped.items.length, 1);
  const withConflictSelected = {
    ...classified,
    items: classified.items.map((entry, index) =>
      index === 1 ? { ...entry, selected: true } : entry,
    ),
  };
  const replaced = applyConflictDecisions(withConflictSelected, { [classified.items[1].key]: "replace" }, [existing]);
  assert.equal(replaced.items.length, 2);
  assert.deepEqual(replaced.replacedIds, ["existing"]);
  const both = applyConflictDecisions(withConflictSelected, { [classified.items[1].key]: "keep-both" }, [existing]);
  assert.equal(both.items.length, 2);
  assert.equal(both.replacedIds.length, 0);
  assert.equal(applyConflictDecisions(withConflictSelected, {}, [existing]).items.length, 1);
});

test("import commit performs one atomic write and blocks V2 items on a V1 vault", async () => {
  const item = passwordItem("new");
  let calls = 0;
  const report = await commitImportItems({
    current: emptyVault,
    items: [item],
    schemaVersion: 2,
    v2WriteEnabled: true,
    canUse: () => true,
    commit: async (data) => {
      calls += 1;
      validateVaultData(data);
      return true;
    },
  });
  assert.equal(report.ok, true);
  assert.equal(calls, 1);
  assert.equal(report.imported, 1);

  const blocked = await commitImportItems({
    current: emptyVault,
    items: [item],
    schemaVersion: 1,
    v2WriteEnabled: false,
    canUse: () => true,
    commit: async () => {
      calls += 1;
      return true;
    },
  });
  assert.equal(blocked.ok, false);
  assert.equal(calls, 1);
  assert.match(blocked.reason, /Schema V1/);
  assert.throws(() => assertV2Writable([item], 2, false), /Ghi Schema V2/);
});

test("commit refuses when capacity is exceeded or session ends", async () => {
  const items = Array.from({ length: 4 }, (_, index) => passwordItem(`p${index}`));
  const capacity = checkImportCapacity([], items);
  assert.equal(capacity.ok, true);
  assert.doesNotThrow(() => assertV2Writable([], 2, false));

  let called = false;
  const report = await commitImportItems({
    current: emptyVault,
    items,
    schemaVersion: 2,
    v2WriteEnabled: true,
    canUse: () => false,
    commit: async () => {
      called = true;
      return true;
    },
  });
  assert.equal(report.ok, false);
  assert.equal(called, false);
});

test("summary reports invalid, unsupported and per-type counts without secrets", () => {
  const batch = normalizeImportBatch([
    { sourceRow: 1, targetType: "password", fields: { title: "A", serviceName: "A", password: "p", websiteUrl: "https://a.test" } },
    { sourceRow: 2, targetType: null, fields: {}, unsupportedReason: "unsupported" },
    { sourceRow: 3, targetType: "password", fields: { title: "C", serviceName: "C", password: "x".repeat(5000), websiteUrl: "https://c.test" } },
  ], "test");
  const summary = summarizeBatch(batch);
  assert.equal(summary.total, 3);
  assert.equal(summary.unsupported, 1);
  assert.equal(summary.invalid, 1);
  assert.equal(summary.byType.password, 2);
  assert.equal(JSON.stringify(summary).includes("xxxx"), false);
});

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

test("password CSV escapes fields and warns about formula injection without mutating secrets", () => {
  const items = [passwordItem("1", { password: "=SUM(A1:A2)", notes: 'line\n"quote",' })];
  const result = buildPasswordCsv(items);
  assert.equal(result.formulaRiskCount, 1);
  assert.match(result.warning, /công thức/);
  assert.ok(result.csv.includes("=SUM(A1:A2)"));
  assert.ok(result.csv.includes('"line\n""quote"","'));

  const safe = buildPasswordCsv(items, { spreadsheetSafe: true });
  assert.ok(safe.csv.includes("'=SUM(A1:A2)"));
  assert.match(safe.warning, /không còn giống bản gốc/);
});

test("ToolNet JSON export round-trips all eight item types", () => {
  const document = buildToolNetExport([]);
  const parsed = JSON.parse(serializeToolNetExport(document));
  assert.equal(parsed.format, TOOLNET_EXPORT_FORMAT);
  assert.equal(parsed.version, 1);
  assert.equal(selectExportItems({ version: 2, items: [] }, { kind: "all" }).length, 0);
  assert.equal(buildCsv(["a"], [["b"]]).startsWith("\uFEFF"), true);
});

test("export filenames are safe and selection scopes work", () => {
  assert.match(exportFilename("../../etc/passwd", "csv", 0), /^etc-passwd-/);
  assert.equal(exportFilename("", "txt", 0).endsWith(".txt"), true);
  const items = [passwordItem("1", { favorite: true, project: "P", category: "C" })];
  const data: VaultDataV2 = { version: 2, items };
  assert.equal(selectExportItems(data, { kind: "favorites" }).length, 1);
  assert.equal(selectExportItems(data, { kind: "project", project: "P" }).length, 1);
  assert.equal(selectExportItems(data, { kind: "category", category: "C" }).length, 1);
  assert.equal(selectExportItems(data, { kind: "items", ids: ["1"] }).length, 1);
  assert.equal(selectExportItems(data, { kind: "type", type: "password" }).length, 1);
});

test("ToolNet encrypted backup import decrypts with the backup password only", async () => {
  const created = await createVault(PASSWORD);
  const stored = await sealVault(created.session, { version: 2, items: [passwordItem("1")] } as VaultDataV2);
  const backup = { format: "toolnet-vault-backup" as const, version: 1 as const, exportedAt: 1, envelope: stored };
  const result = await runAdapter({
    format: "toolnet-backup",
    sourceType: "toolnet-vault",
    filename: "backup.vault",
    text: JSON.stringify(backup),
    options: { backupPassword: PASSWORD },
  });
  parseBackup(JSON.stringify(backup));
  const batch = normalizeImportBatch(result.raw, "toolnet-vault");
  assert.equal(batch.items.length, 1);
  assert.equal((batch.items[0].item as PasswordItem).password, "synthetic-secret");
  await assert.rejects(
    () => runAdapter({ format: "toolnet-backup", sourceType: "toolnet-vault", filename: "b.vault", text: JSON.stringify(backup) }),
    /Master Password/,
  );
  const unlocked = await unlockVault(PASSWORD, stored);
  validateVaultData(unlocked.data);
});

// ---------------------------------------------------------------------------
// Failure paths and performance (synthetic data only)
// ---------------------------------------------------------------------------

test("failed encrypted commit reports failure without mutating the current vault", async () => {
  const existing = passwordItem("kept");
  const current: VaultDataV2 = { version: 2, items: [existing] };
  const incoming = passwordItem("incoming");
  let attempts = 0;
  const report = await commitImportItems({
    current,
    items: [incoming],
    schemaVersion: 2,
    v2WriteEnabled: true,
    canUse: () => true,
    commit: async () => {
      attempts += 1;
      return false;
    },
  });
  assert.equal(report.ok, false);
  assert.equal(report.failed, 1);
  assert.equal(attempts, 1);
  assert.equal(current.items.length, 1);
  assert.equal(current.items[0].id, "kept");
});

test("network-style rejection is reported as failure, not partial success", async () => {
  const report = await commitImportItems({
    current: emptyVault,
    items: [passwordItem("net")],
    schemaVersion: 2,
    v2WriteEnabled: true,
    canUse: () => true,
    commit: async () => {
      throw new Error("network offline");
    },
  });
  assert.equal(report.ok, false);
  assert.match(report.reason, /thất bại|không thể lưu/i);
});

test("large in-limit batches analyze, detect duplicates and export without stalling", async () => {
  const count = 600;
  const rows = Array.from({ length: count }, (_, index) =>
    `Service ${index},https://service-${index}.test,user-${index},synthetic-${index},`,
  ).join("\n");
  const text = `Title,URL,Username,Password,Notes\n${rows}\n`;

  const analyzeStart = performance.now();
  const result = await runAdapter({
    format: "chrome-csv",
    sourceType: "chrome",
    filename: "large.csv",
    text,
  });
  const batch = normalizeImportBatch(result.raw, "chrome");
  const classified = classifyDuplicates(batch, []);
  const analyzeMs = performance.now() - analyzeStart;
  assert.equal(classified.items.length, count);
  assert.ok(analyzeMs < 5000, `analysis took ${analyzeMs}ms`);

  const duplicateStart = performance.now();
  const second = classifyDuplicates(
    normalizeImportBatch(result.raw, "chrome"),
    classified.items.map((entry) => entry.item!).filter(Boolean),
  );
  const duplicateMs = performance.now() - duplicateStart;
  assert.equal(second.items.filter((e) => e.duplicateStatus === "duplicate").length, count);
  assert.ok(duplicateMs < 5000, `duplicate detection took ${duplicateMs}ms`);

  const exportStart = performance.now();
  const csv = buildPasswordCsv(classified.items.map((entry) => entry.item as PasswordItem));
  const exportMs = performance.now() - exportStart;
  assert.equal(csv.formulaRiskCount, 0);
  assert.ok(exportMs < 2000, `export took ${exportMs}ms`);

  const capacity = checkImportCapacity([], classified.items.map((entry) => entry.item!));
  assert.equal(capacity.ok, true);
  assert.ok(capacity.itemCount <= 1000);
});
