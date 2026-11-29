/**
 * Synthetic-data security smoke for Giai đoạn 10.9.
 * Invoked by scripts/security-smoke.mjs; no real credentials and no network.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { parseCsv } from "../src/modules/import-export/parsers/csv-parser";
import { parseSafeJson } from "../src/modules/import-export/parsers/json-parser";
import { parseSafeXml } from "../src/modules/import-export/parsers/xml-parser";
import { runAdapter } from "../src/modules/import-export/adapters";
import { normalizeImportBatch } from "../src/modules/import-export/utils/import-normalization";
import { commitImportItems } from "../src/modules/import-export/utils/import-commit";
import type { PasswordItem } from "../src/core/vault/schema/types";

const root = process.cwd();
const moduleRoot = join(root, "src/modules/import-export");

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const sourceFiles = walk(moduleRoot).filter((path) => /\.tsx?$/.test(path));
const combined = sourceFiles.map((path) => readFileSync(path, "utf8")).join("\n");

const forbidden: Array<[RegExp, string]> = [
  [/\bfetch\s*\(/, "network fetch"],
  [/XMLHttpRequest|\bsendBeacon\s*\(/, "network request"],
  [/localStorage\.setItem|sessionStorage\.setItem/, "browser storage write"],
  [/console\.(log|debug|info)\s*\(/, "console logging"],
  [/\beval\s*\(|new Function\s*\(/, "dynamic code execution"],
];
for (const [pattern, label] of forbidden) {
  assert.equal(pattern.test(combined), false, `Import/export code contains ${label}`);
}
assert.equal(
  parseCsv.toString().includes('split(",")'),
  false,
  "CSV parser must not use split(',')",
);

async function main(): Promise<void> {
const syntheticSecret = "SYNTHETIC-SMOKE-SECRET-2026";
const syntheticCsv = `Title,URL,Username,Password\nSynthetic,not-a-url,user,"${syntheticSecret}"\n`;
const parsed = parseCsv(syntheticCsv);
assert.equal(parsed.rows[0][3], syntheticSecret);

assert.throws(
  () => parseSafeJson(`{"__proto__":{"x":"${syntheticSecret}"}}`),
  /không được phép/,
);
assert.throws(
  () => parseSafeXml(`<!DOCTYPE foo [<!ENTITY x "${syntheticSecret}">]><KeePassFile/>`),
  /khai báo/,
);
assert.throws(
  () => parseSafeXml(`<KeePassFile>&custom;</KeePassFile>`),
  /thực thể/,
);
assert.throws(
  () => parseCsv("a,b\n".repeat(3000), { maxRows: 100 }),
  /dòng/,
);

const bundle = await runAdapter({
  format: "chrome-csv",
  sourceType: "chrome",
  filename: "synthetic.csv",
  text: syntheticCsv,
});
const batch = normalizeImportBatch(bundle.raw, "chrome");
assert.equal(batch.items.length, 1);
assert.equal(batch.items[0].validationErrors.length, 0);
const item = batch.items[0].item as PasswordItem;
assert.equal(item.password, syntheticSecret);
assert.equal(item.websiteUrl, "");
assert.ok(item.notes.includes("not-a-url"));
assert.equal(JSON.stringify(batch).includes(syntheticSecret), true);
const summaryText = JSON.stringify({
  errors: batch.items.flatMap((entry) => entry.validationErrors),
  warnings: bundle.warnings,
});
assert.equal(summaryText.includes(syntheticSecret), false);

let writes = 0;
const blocked = await commitImportItems({
  current: { version: 2, items: [] },
  items: [item],
  schemaVersion: 1,
  v2WriteEnabled: false,
  canUse: () => false,
  commit: async () => {
    writes += 1;
    return true;
  },
});
assert.equal(blocked.ok, false);
assert.equal(writes, 0);

console.log("SUCCESS: Import/export synthetic security smoke passed (parsers, adapters, session guard, static audit)");
console.log("SUCCESS: No import file, plaintext export or secret logged/stored/uploaded by import-export modules");
}

void main();
