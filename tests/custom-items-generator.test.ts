import test from "node:test";
import assert from "node:assert/strict";
import type { CustomItem } from "../src/core/vault/schema/types";
import { validateVaultItem } from "../src/core/vault/validation/validate";
import { createItem, updateItem } from "../src/core/vault/operations/operations";
import { generatePassword, generatePassphrase, generatePin, generateToken, generateUuid, secureRandomIndex } from "../src/modules/password-generator";
import { searchCustomItems } from "../src/modules/custom-items/utils/custom-item-search";
import { mergeBackupData } from "../src/core/backup/merge";
import { PASSPHRASE_WORDS } from "../src/modules/password-generator/wordlist";
import { searchItems } from "../src/core/vault/selectors/selectors";
import { duplicateCustomInput, templateFields, CUSTOM_TEMPLATES } from "../src/modules/custom-items/utils/custom-item";

function sequenceSource() {
  let next = 0;
  return (length: number) => Uint8Array.from({ length }, () => {
    const value = next;
    next = (next + 1) % 251;
    return value;
  });
}

const metadata = { title: "Synthetic custom", category: "Testing", project: "toolnet", tags: ["synthetic"], favorite: false, createdAt: 1, updatedAt: 1 };
const item: CustomItem = {
  ...metadata,
  id: "custom-test",
  type: "custom",
  fields: [
    { id: "f-text", key: "display", label: "Display", type: "text", value: "hello", revealed: false, sensitive: false, order: 0 },
    { id: "f-secret", key: "secret", label: "Secret", type: "secret", value: "synthetic-secret", revealed: false, sensitive: true, order: 1 },
    { id: "f-password", key: "password", label: "Password", type: "password", value: "synthetic-password", revealed: false, sensitive: true, order: 2 },
    { id: "f-url", key: "url", label: "URL", type: "URL", value: "https://example.test/path", revealed: false, sensitive: false, order: 3 },
    { id: "f-email", key: "email", label: "Email", type: "email", value: "synthetic@example.test", revealed: false, sensitive: false, order: 4 },
    { id: "f-number", key: "number", label: "Number", type: "number", value: "42", revealed: false, sensitive: false, order: 5 },
    { id: "f-multiline", key: "multiline", label: "Multiline", type: "multiline", value: "line 1\nline 2", revealed: false, sensitive: false, order: 6 },
    { id: "f-date", key: "date", label: "Date", type: "date", value: "2026-01-01", revealed: false, sensitive: false, order: 7 },
    { id: "f-boolean", key: "boolean", label: "Boolean", type: "boolean", value: "true", revealed: false, sensitive: false, order: 8 },
    { id: "f-code", key: "code", label: "Code", type: "code", value: "const synthetic = true;", revealed: false, sensitive: false, order: 9 },
  ],
  notes: "Synthetic notes",
};

test("validates all custom field types and keeps stable field IDs/order", () => {
  validateVaultItem(item);
  assert.deepEqual(item.fields.map((field) => field.id), ["f-text", "f-secret", "f-password", "f-url", "f-email", "f-number", "f-multiline", "f-date", "f-boolean", "f-code"]);
  assert.throws(() => validateVaultItem({ ...item, fields: [{ ...item.fields[0], id: "duplicate" }, { ...item.fields[1], id: "duplicate" }] }));
  assert.throws(() => validateVaultItem({ ...item, fields: [{ ...item.fields[0], type: "URL", value: "javascript:alert(1)" }] }));
  assert.throws(() => validateVaultItem({ ...item, fields: [{ ...item.fields[4], value: "not-an-email" }] }));
  assert.throws(() => validateVaultItem({ ...item, fields: [{ ...item.fields[5], value: "Infinity" }] }));
  assert.throws(() => validateVaultItem({ ...item, fields: [{ ...item.fields[7], value: "2025-02-29" }] }));
  assert.throws(() => validateVaultItem({ ...item, fields: [{ ...item.fields[8], value: "yes" }] }));
  assert.throws(() => validateVaultItem({ ...item, fields: [{ ...item.fields[0], order: 1 }, { ...item.fields[1], order: 1 }] }));
  assert.doesNotThrow(() => validateVaultItem({
    ...item,
    fields: [{ key: "old-url", type: "URL", value: "legacy://custom string", revealed: false }],
  }), "legacy V2 Custom Item fields must retain their original accepted shape");
  assert.doesNotThrow(() => validateVaultItem({
    ...item,
    fields: [{ id: "long-code", key: "code", label: "Code", type: "code", value: "x".repeat(6000), revealed: false, order: 0 }],
  }), "new multiline/code fields support the content-size limit");
});

test("custom items use the shared immutable CRUD operations", () => {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...input } = item;
  void _id;
  void _createdAt;
  void _updatedAt;
  const created = createItem({ version: 2, items: [] }, input);
  assert.equal(created.items.length, 1);
  const id = created.items[0].id;
  const updated = updateItem(created, id, { fields: item.fields.map((field) => ({ ...field, id: field.id ? `${field.id}-updated` : field.id })) }, 2);
  assert.equal(updated.items[0].updatedAt, 2);
  assert.equal(updated.items[0].type, "custom");
});

test("custom fields merge with the existing mixed-type backup workflow", () => {
  const base = { version: 2 as const, items: [item] };
  const duplicate = mergeBackupData(base, { version: 2, items: [item] });
  assert.equal(duplicate.duplicates, 1);
  assert.equal(duplicate.conflicts, 0);
  const changed: CustomItem = { ...item, fields: item.fields.map((field) => field.id === "f-text" ? { ...field, value: "changed" } : field) };
  assert.equal(mergeBackupData(base, { version: 2, items: [changed] }).conflicts, 1);
});

test("custom search includes labels but not sensitive values", () => {
  const foundByLabel = searchCustomItems([item], { query: "display", category: "", project: "", provider: "", status: "", favorite: false, sort: "updated" });
  const hiddenSecret = searchCustomItems([item], { query: "synthetic-secret", category: "", project: "", provider: "", status: "", favorite: false, sort: "updated" });
  assert.equal(foundByLabel.length, 1);
  assert.equal(hiddenSecret.length, 0);
  const globalByLabel = searchItems({ version: 2, items: [item] }, "Display");
  const globalBySecret = searchItems({ version: 2, items: [item] }, "synthetic-secret");
  assert.equal(globalByLabel.length, 1);
  assert.equal(globalBySecret.length, 0);
});

test("templates and duplication generate distinct stable field IDs", () => {
  const template = CUSTOM_TEMPLATES[0];
  assert.ok(template);
  const first = templateFields(template);
  const second = templateFields(template);
  assert.ok(first.every((field) => field.id && field.id.length >= 10));
  assert.equal(new Set(first.map((field) => field.id)).size, first.length);
  assert.notDeepEqual(first.map((field) => field.id), second.map((field) => field.id));
  const duplicate = duplicateCustomInput(item);
  assert.equal(new Set(duplicate.fields.map((field) => field.id)).size, item.fields.length);
  assert.notEqual(duplicate.fields[0].id, item.fields[0].id);
  assert.ok(duplicate.fields.every((field) => !field.revealed));
});

test("generators use an injectable secure byte source and satisfy their contracts", () => {
  assert.equal(PASSPHRASE_WORDS.length, 2048);
  assert.equal(new Set(PASSPHRASE_WORDS).size, 2048);
  assert.equal(PASSPHRASE_WORDS.every((word, index) => index === 0 || PASSPHRASE_WORDS[index - 1] <= word), true);
  const password = generatePassword({ length: 32, randomBytes: sequenceSource() });
  assert.equal(password.length, 32);
  assert.match(password, /[a-z]/);
  assert.match(password, /[A-Z]/);
  assert.match(password, /[0-9]/);
  assert.match(password, /[^A-Za-z0-9]/);
  assert.equal(generatePin({ length: 8, randomBytes: sequenceSource() }).length, 8);
  assert.equal(generatePassphrase({ words: 4, randomBytes: sequenceSource() }).split("-").length, 4);
  assert.match(generateToken({ bytes: 24, randomBytes: sequenceSource() }), /^[0-9a-f]{48}$/);
  assert.match(generateUuid(sequenceSource()), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  let draw = 0;
  const rejectedEdgeSource = () => {
    draw += 1;
    return draw === 1 ? Uint8Array.of(255, 255, 255, 255) : Uint8Array.of(0, 0, 0, 2);
  };
  assert.equal(secureRandomIndex(3, rejectedEdgeSource), 2);
  assert.equal(draw, 2, "out-of-range values must be rejected rather than reduced modulo the bound");
  assert.doesNotMatch(generatePassword({ length: 24, excludeAmbiguous: true, randomBytes: sequenceSource() }), /[Il1O0o|]/);
});
