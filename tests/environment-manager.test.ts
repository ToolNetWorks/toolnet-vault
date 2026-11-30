import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  createVault,
  sealVault,
  unlockVault,
} from "../src/core/crypto/master-key";

import {
  rekeyVault,
} from "../src/core/crypto/rekey";

import {
  createItem,
  deleteItem,
  toggleFavorite,
  updateItem,
} from "../src/core/vault/operations/operations";

import {
  createVaultController,
} from "../src/core/vault/controller";

import {
  migrateVaultData,
  downgradeToV1,
  resolveStoredData,
} from "../src/core/vault/migrations/migrate";

import {
  mergeBackupData,
} from "../src/core/backup/merge";

import {
  createBackup,
  parseBackup,
} from "../src/core/backup/format";

import {
  validateVaultItem,
  utf8Bytes,
} from "../src/core/vault/validation/validate";

import {
  searchItems,
  countByType,
  getTotpItems,
} from "../src/core/vault/selectors/selectors";

import {
  validateSnapshot,
} from "../src/core/storage/offline-snapshot";

import {
  MAX_ENV_FILE_BYTES,
  MAX_ITEM_BYTES,
} from "../src/core/vault/schema/limits";

import {
  isWriteProtocolAllowed,
  minimumWriteProtocol,
  parseWriteProtocol,
  WRITE_PROTOCOL_HEADER,
} from "../src/core/sync/protocol";

import type {
  AuthenticatorAccount,
} from "../src/modules/authenticator/types";

import type {
  ApiKeyItem,
  EnvironmentItem,
  PasswordItem,
  SshItem,
  VaultDataV2,
} from "../src/core/vault/schema/types";

import {
  parseEnv,
  serializeEnv,
  setVariableValue,
  setVariableKey,
  addVariable,
  removeVariable,
  duplicateVariable,
  moveVariable,
  addComment,
} from "../src/modules/environment/utils/env-parser";

import {
  validateEnv,
} from "../src/modules/environment/utils/env-validation";

import {
  compareEnv,
  missingKeysText,
  revealValue,
} from "../src/modules/environment/utils/env-comparison";

import {
  ENV_FILENAME_PRESETS,
  isValidEnvFilename,
  safeDownloadFilename,
  isValidRelativePath,
} from "../src/modules/environment/utils/env-filename";

import {
  readEnvFile,
  inspectPastedEnv,
} from "../src/modules/environment/utils/env-import";

import {
  buildSafeTemplate,
  templateKeys,
} from "../src/modules/environment/utils/env-template";

import {
  assignmentText,
} from "../src/modules/environment/utils/env-export";

import {
  emptyEnvironmentInput,
  toNewEnvironmentInput,
  environmentTitle,
  type EnvironmentItemInput,
} from "../src/modules/environment/utils/env-display";

import {
  DEFAULT_ENVIRONMENT_FILTERS,
  filterEnvironment,
  sortEnvironment,
  environmentSearchableText,
  environmentProjects,
  environmentServices,
} from "../src/modules/environment/utils/env-search";

const PASSWORD = "Synthetic-Env-Password-2026";
const NEW_PASSWORD = "Synthetic-Env-Password-Rotated-2026";
const createdPromise = createVault(PASSWORD);

const sampleEnv = [
  "# Application",
  "APP_NAME=ToolNet",
  "APP_PORT=3000",
  "DEBUG=false",
  "# Database",
  'DATABASE_URL="libsql://example.invalid"',
  'DATABASE_TOKEN="synthetic-test-token"',
  "# Empty value",
  "OPTIONAL_VALUE=",
  "# Special characters",
  'EXAMPLE_VALUE="a=b#c"',
  "",
].join("\n");

const account: AuthenticatorAccount = {
  id: "totp-keep",
  type: "totp",
  issuer: "Synthetic Issuer",
  account: "user@synthetic.invalid",
  secret: "JBSWY3DPEHPK3PXP",
  category: "Development",
  algorithm: "SHA-1",
  digits: 6,
  period: 30,
  favorite: false,
  createdAt: 1,
  updatedAt: 2,
};

const passwordItem: PasswordItem = {
  id: "password-keep",
  type: "password",
  title: "Synthetic password",
  serviceName: "Synthetic Service",
  websiteUrl: "https://example.invalid",
  username: "user",
  email: "user@example.invalid",
  password: "keep-password",
  category: "Development",
  project: "ToolNet Vault",
  tags: [],
  notes: "",
  favorite: false,
  createdAt: 3,
  updatedAt: 4,
};

const apiKeyItem: ApiKeyItem = {
  id: "api-key-keep",
  type: "api_key",
  title: "Synthetic API key",
  provider: "Synthetic API",
  keyName: "key",
  apiKey: "synthetic-key",
  environment: "production",
  category: "Development",
  project: "ToolNet Vault",
  tags: [],
  notes: "",
  favorite: false,
  createdAt: 5,
  updatedAt: 6,
};

const sshItem: SshItem = {
  id: "ssh-keep",
  type: "ssh",
  title: "Synthetic server",
  serverName: "web-01",
  host: "203.0.113.10",
  port: 22,
  username: "root",
  password: "",
  privateKey: "",
  publicKey: "",
  passphrase: "",
  provider: "Hetzner",
  region: "eu-central",
  notes: "",
  category: "Hosting & Cloud",
  project: "ToolNet Vault",
  tags: [],
  favorite: false,
  createdAt: 7,
  updatedAt: 8,
};

const input = {
  type: "environment" as const,
  title: "ToolNet API Production",
  projectName: "ToolNet API",
  serviceName: "backend",
  environment: "production" as const,
  filename: ".env.production",
  relativePath: "backend/.env.production",
  rawContent: sampleEnv,
  notes: "Synthetic ENV note",
  category: "Development",
  project: "ToolNet Vault",
  tags: ["env", "production"],
  favorite: false,
};

function base(): VaultDataV2 {
  return {
    version: 2,
    items: [
      account,
      passwordItem,
      apiKeyItem,
      sshItem,
    ],
  };
}

function withEnv(
  overrides: Partial<EnvironmentItemInput> = {},
): { data: VaultDataV2; item: EnvironmentItem } {
  const data = createItem(base(), {
    ...input,
    ...overrides,
  });

  return {
    data,
    item: data.items.find(
      (entry) => entry.type === "environment",
    ) as EnvironmentItem,
  };
}

test("Creates an ENV item with rawContent as the only stored content", () => {
  const { data, item } = withEnv();

  assert.equal(data.items.length, 5);
  assert.deepEqual(data.items.slice(0, 4), [
    account,
    passwordItem,
    apiKeyItem,
    sshItem,
  ]);
  assert.equal(item.rawContent, sampleEnv);
  assert.equal(item.variables, undefined);
  assert.equal(item.serviceName, "backend");
  assert.equal(item.relativePath, "backend/.env.production");
  validateVaultItem(item);
});

test("Legacy EnvironmentItem with variables and no new fields still validates", () => {
  assert.doesNotThrow(() =>
    validateVaultItem({
      id: "legacy-env",
      type: "environment",
      title: "Legacy ENV",
      projectName: "Legacy",
      environment: "development",
      filename: ".env",
      variables: [
        { key: "OLD_KEY", value: "old-value" },
      ],
      rawContent: "OLD_KEY=old-value\n",
      notes: "",
      category: "",
      project: "",
      tags: [],
      favorite: false,
      createdAt: 1,
      updatedAt: 2,
    }),
  );
});

test("CRUD, duplicate and favorite preserve raw content and new id", () => {
  const { data, item } = withEnv();
  const favorited = toggleFavorite(data, item.id, 100);
  assert.equal(
    (favorited.items.find(
      (entry) => entry.id === item.id,
    ) as EnvironmentItem).favorite,
    true,
  );

  const edited = updateItem(
    favorited,
    item.id,
    { projectName: "ToolNet Service Bot" },
    101,
  );
  assert.equal(
    (edited.items.find(
      (entry) => entry.id === item.id,
    ) as EnvironmentItem).projectName,
    "ToolNet Service Bot",
  );

  const copyInput = toNewEnvironmentInput(item);
  assert.equal(
    Object.hasOwn(copyInput, "id"),
    false,
  );
  assert.equal(copyInput.variables, undefined);
  const duplicated = createItem(edited, {
    ...copyInput,
    title: `${item.title} (bản sao)`,
  });
  const copy = duplicated.items.find(
    (entry) =>
      entry.type === "environment" &&
      entry.title.endsWith("(bản sao)"),
  ) as EnvironmentItem;
  assert.notEqual(copy.id, item.id);
  assert.equal(copy.rawContent, item.rawContent);

  const removed = deleteItem(duplicated, item.id);
  assert.equal(removed.items.length, 5);
  assert.equal(
    removed.items.some((entry) => entry.id === item.id),
    false,
  );
});

test("Parser handles assignments, quotes, comments, duplicates and exports", () => {
  const parsed = parseEnv(sampleEnv);
  assert.equal(parsed.variables.length, 7);
  assert.equal(parsed.variables[0].key, "APP_NAME");
  assert.equal(parsed.variables[0].value, "ToolNet");
  assert.equal(
    parsed.variables.find((v) => v.key === "OPTIONAL_VALUE")?.empty,
    true,
  );
  assert.equal(
    parsed.variables.find((v) => v.key === "EXAMPLE_VALUE")?.value,
    "a=b#c",
  );
  assert.equal(
    parsed.variables.find((v) => v.key === "DATABASE_URL")?.value,
    "libsql://example.invalid",
  );
  assert.equal(serializeEnv(parsed), sampleEnv);
});

test("Parser handles single quotes, inline comments, export and whitespace", () => {
  const raw = [
    "# leading",
    "export TOKEN='single quoted # value'",
    "KEY = spaced value # inline",
    "EMPTY=",
  ].join("\r\n");

  const parsed = parseEnv(raw);
  assert.equal(parsed.eol, "\r\n");
  assert.equal(parsed.variables.length, 3);
  assert.equal(parsed.variables[0].key, "TOKEN");
  assert.equal(
    parsed.variables[0].value,
    "single quoted # value",
  );
  assert.equal(parsed.variables[1].value, "spaced value");
  assert.equal(serializeEnv(parsed), raw);
});

test("Parser preserves BOM, Unicode, JSON, JWT-length tokens and multiline PEM", () => {
  const raw = [
    "UNICODE=tên·miền 中文 🚀",
    'JSON_VALUE={"a":1,"b":[true,false]}',
    `TOKEN=${"eyJhbGciOiJIUzI1NiJ9.synthetic.signature".repeat(20)}`,
    'PEM="-----BEGIN PRIVATE KEY-----',
    "aGVsbG8=",
    "-----END PRIVATE KEY-----" + '"',
    "AFTER=ok",
  ].join("\n");
  const content = `\uFEFF${raw}`;

  const parsed = parseEnv(content);
  assert.equal(parsed.hasBom, true);
  assert.equal(parsed.variables.length, 5);
  assert.equal(parsed.variables[0].value, "tên·miền 中文 🚀");
  assert.equal(
    JSON.parse(parsed.variables[1].value).b[0],
    true,
  );
  assert.ok(parsed.variables[2].value.length >= 800);
  assert.equal(parsed.variables[3].multiline, true);
  assert.match(
    parsed.variables[3].value,
    /BEGIN PRIVATE KEY/,
  );
  assert.equal(parsed.variables[3].value.includes("\n"), true);
  assert.equal(serializeEnv(parsed), content);
});

test("Parser keeps duplicate keys as separate occurrences", () => {
  const raw = "TOKEN=first\nTOKEN=second\nTOKEN=third\n";
  const parsed = parseEnv(raw);
  assert.equal(parsed.variables.length, 3);
  assert.deepEqual(
    parsed.variables.map((v) => v.value),
    ["first", "second", "third"],
  );

  const validation = validateEnv(parsed);
  assert.deepEqual(validation.duplicates, ["TOKEN"]);
  assert.equal(
    validation.issues.some(
      (issue) => issue.code === "duplicate-key",
    ),
    true,
  );

  const edited = setVariableValue(
    parsed,
    parsed.variables[1].occurrence,
    "changed",
  );
  assert.equal(
    serializeEnv(edited),
    "TOKEN=first\nTOKEN=changed\nTOKEN=third\n",
  );
});

test("Lossless editing changes only the targeted line", () => {
  const parsed = parseEnv(sampleEnv);
  const target = parsed.variables.find(
    (variable) => variable.key === "DEBUG",
  )!;
  const edited = setVariableValue(
    parsed,
    target.occurrence,
    "true",
  );
  const before = sampleEnv.split("\n");
  const after = serializeEnv(edited).split("\n");

  assert.equal(after.length, before.length);
  for (let index = 0; index < before.length; index += 1) {
    if (index !== target.lineIndex) {
      assert.equal(after[index], before[index]);
    }
  }
  assert.equal(after[target.lineIndex], "DEBUG=true");
});

test("Parser reports unsupported lines and unclosed quotes without executing content", () => {
  const raw = [
    "GOOD=ok",
    "1BAD=value",
    "MISSING_ASSIGNMENT",
    'BROKEN="unterminated',
  ].join("\n");

  const parsed = parseEnv(raw);
  const validation = validateEnv(parsed);

  assert.equal(serializeEnv(parsed), raw);
  assert.equal(
    validation.issues.some(
      (issue) => issue.code === "invalid-name",
    ),
    true,
  );
  assert.equal(
    validation.issues.some(
      (issue) => issue.code === "unsupported-syntax",
    ),
    true,
  );
  assert.equal(
    validation.issues.some(
      (issue) => issue.code === "unclosed-quote" &&
        issue.severity === "error",
    ),
    true,
  );

  const substitutions = parseEnv(
    [
      "INTERPOLATE=${OTHER_VARIABLE}",
      "COMMAND=$(id)",
      "BACKTICK=`whoami`",
    ].join("\n"),
  );
  const substitutionValidation = validateEnv(
    substitutions,
  );
  assert.equal(
    substitutionValidation.issues.filter(
      (issue) => issue.code === "literal-substitution",
    ).length,
    3,
  );

  const interpolate = substitutions.variables.find(
    (variable) => variable.key === "INTERPOLATE",
  )!;
  assert.equal(
    interpolate.value,
    "${OTHER_VARIABLE}",
  );

  const source = readFileSync(
    "src/modules/environment/utils/env-parser.ts",
    "utf8",
  );
  for (const forbidden of [
    "child_process",
    "eval(",
    "new Function",
    "execSync(",
    "child_process",
  ]) {
    assert.equal(source.includes(forbidden), false);
  }
});

test("Variable operations keep comments, order and EOL style", () => {
  const parsed = parseEnv(sampleEnv);
  const first = parsed.variables[0].occurrence;

  let next = setVariableKey(parsed, first, "APP_ID");
  assert.equal(
    next.lines[1].raw,
    "APP_ID=ToolNet\n",
  );
  assert.equal(next.lines[0].raw, "# Application\n");

  next = addVariable(next, "ADDED", "value", first);
  assert.equal(next.variables.length, 8);
  assert.equal(
    next.lines[1].raw,
    "ADDED=value\n",
  );

  next = addComment(next, "new note", first);
  assert.equal(
    serializeEnv(next).includes(
      "# new note\nADDED=value\n",
    ),
    true,
  );

  next = duplicateVariable(next, first);
  assert.equal(next.variables.length, 9);

  next = moveVariable(next, first, 1);
  assert.equal(next.variables.length, 9);

  next = removeVariable(next, first);
  assert.equal(next.variables.length, 8);
  assert.equal(
    serializeEnv(next).includes("# Application"),
    true,
  );
  assert.equal(
    serializeEnv(next).includes("# Special characters"),
    true,
  );
});

test("Filename validation blocks traversal, absolute paths and control characters", () => {
  for (const name of ENV_FILENAME_PRESETS) {
    assert.equal(isValidEnvFilename(name), true);
  }
  assert.equal(isValidEnvFilename("custom.env"), true);
  assert.equal(isValidEnvFilename("../.env"), false);
  assert.equal(isValidEnvFilename("/etc/.env"), false);
  assert.equal(isValidEnvFilename("backend/.env"), false);
  assert.equal(isValidEnvFilename(".env\u0000"), false);
  assert.equal(isValidEnvFilename("C:\\.env"), false);
  assert.equal(
    safeDownloadFilename("../../etc/passwd"),
    ".env",
  );
  assert.equal(isValidRelativePath("backend/.env"), true);
  assert.equal(isValidRelativePath("../backend/.env"), false);
  assert.equal(isValidRelativePath("/backend/.env"), false);
});

test("Import validates size, UTF-8, BOM and empty content", async () => {
  const file = new File([sampleEnv], ".env", {
    type: "text/plain",
  });
  const imported = await readEnvFile(file);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.raw, sampleEnv);
    assert.equal(imported.variableCount, 7);
    assert.equal(imported.validation.errors, 0);
  }

  const bomFile = new File([`\uFEFF${sampleEnv}`], ".env");
  const withBom = await readEnvFile(bomFile);
  assert.equal(withBom.ok, true);
  if (withBom.ok) {
    assert.equal(withBom.hasBom, true);
    assert.equal(
      serializeEnv(parseEnv(withBom.raw)),
      `\uFEFF${sampleEnv}`,
    );
  }

  const huge = new File(
    ["x".repeat(MAX_ENV_FILE_BYTES + 1)],
    "huge.env",
  );
  assert.equal((await readEnvFile(huge)).ok, false);

  const invalid = new File(
    [new Uint8Array([0xff, 0xfe, 0x00])],
    "invalid.env",
  );
  const rejected = await readEnvFile(invalid);
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.match(rejected.reason, /UTF-8/);
  }

  assert.equal(inspectPastedEnv("").ok, false);
  assert.equal(
    inspectPastedEnv("x".repeat(MAX_ENV_FILE_BYTES + 1)).ok,
    false,
  );
});

test("Safe template removes values and sensitive comments by default", () => {
  const raw = [
    "# API token: synthetic-secret-in-comment",
    "DATABASE_TOKEN=super-secret-value",
    'URL="https://user:secret@example.invalid"',
    "EMPTY=",
  ].join("\n");
  const parsed = parseEnv(raw);
  const template = buildSafeTemplate(parsed);

  assert.equal(
    template,
    "DATABASE_TOKEN=\nURL=\nEMPTY=",
  );
  for (const secret of [
    "super-secret-value",
    "synthetic-secret-in-comment",
    "user:secret",
  ]) {
    assert.equal(template.includes(secret), false);
  }
  assert.deepEqual(templateKeys(parsed), [
    "DATABASE_TOKEN",
    "URL",
    "EMPTY",
  ]);

  const withComments = buildSafeTemplate(parsed, {
    includeComments: true,
  });
  assert.equal(
    withComments.includes(
      "synthetic-secret-in-comment",
    ),
    true,
  );
});

test("Copy tools expose assignments without changing stored content", () => {
  const parsed = parseEnv(sampleEnv);
  const variable = parsed.variables[0];
  assert.equal(
    assignmentText(variable),
    "APP_NAME=ToolNet",
  );
  assert.equal(
    serializeEnv(parsed),
    sampleEnv,
  );
  assert.equal(
    assignmentText(parsed.variables.find(
      (entry) => entry.key === "OPTIONAL_VALUE",
    )!),
    "OPTIONAL_VALUE=",
  );
});

test("Comparison reports missing, extra, changed, duplicate and empty keys", () => {
  const a = parseEnv([
    "SHARED=one",
    "ONLY_A=a",
    "EMPTY_A=",
    "DUP=x",
    "DUP=y",
  ].join("\n"));
  const b = parseEnv([
    "SHARED=two",
    "ONLY_B=b",
    "EMPTY_B=",
    "DUP=z",
  ].join("\n"));

  const comparison = compareEnv(a, b);
  assert.deepEqual(comparison.onlyA, ["EMPTY_A", "ONLY_A"]);
  assert.deepEqual(comparison.onlyB, ["EMPTY_B", "ONLY_B"]);
  assert.deepEqual(comparison.changed, ["SHARED"]);
  assert.deepEqual(comparison.duplicatesA, ["DUP"]);
  assert.deepEqual(comparison.duplicatesB, []);
  assert.deepEqual(comparison.emptyA, ["EMPTY_A"]);
  assert.deepEqual(comparison.emptyB, ["EMPTY_B"]);

  for (const row of comparison.rows) {
    assert.equal(
      Object.hasOwn(row, "value"),
      false,
    );
  }
  assert.equal(revealValue(a, "SHARED"), "one");
  assert.equal(revealValue(a, "MISSING"), null);

  const missing = missingKeysText(a, b);
  assert.equal(
    missing.includes("ONLY_A="),
    true,
  );
  assert.equal(
    missing.includes("a"),
    false,
  );
});

test("Search and filters use metadata and KEY names, never VALUES", () => {
  const { data, item } = withEnv();
  const text = environmentSearchableText(item);

  for (const term of [
    "toolnet api",
    "backend",
    ".env.production",
    "production",
    "toolnet vault",
    "app_name",
    "database_token",
  ]) {
    assert.ok(text.includes(term));
  }
  assert.equal(
    text.includes("synthetic-test-token"),
    false,
  );

  assert.equal(
    searchItems(data, "APP_PORT").length,
    1,
  );
  assert.equal(
    searchItems(data, "synthetic-test-token").length,
    0,
  );
  assert.equal(countByType(data).environment, 1);

  assert.equal(
    filterEnvironment([item], DEFAULT_ENVIRONMENT_FILTERS).length,
    1,
  );
  assert.equal(
    filterEnvironment(
      [item],
      {
        ...DEFAULT_ENVIRONMENT_FILTERS,
        project: "Other",
      },
    ).length,
    0,
  );
  assert.equal(
    filterEnvironment(
      [item],
      {
        ...DEFAULT_ENVIRONMENT_FILTERS,
        service: "backend",
        environment: "production",
      },
    ).length,
    1,
  );

  assert.deepEqual(
    sortEnvironment(
      [item, { ...item, id: "second", title: "alpha" }],
      "title-asc",
    ).map((entry) => entry.title),
    ["alpha", item.title],
  );
  assert.deepEqual(
    environmentProjects([item]),
    ["ToolNet API"],
  );
  assert.deepEqual(
    environmentServices([item]),
    ["backend"],
  );
  assert.equal(
    environmentTitle(item),
    "ToolNet API Production",
  );
});

test("Empty input starts with .env and port-free defaults", () => {
  const empty = emptyEnvironmentInput();
  assert.equal(empty.filename, ".env");
  assert.equal(empty.environment, "development");
  assert.equal(empty.rawContent, "");
  assert.equal(empty.variables, undefined);
});

test("Backup merge distinguishes project, service, environment, filename and path", () => {
  const current = withEnv().data;
  const variants = [
    withEnv({ serviceName: "dashboard" }).data,
    withEnv({ environment: "development" }).data,
    withEnv({ filename: ".env.local" }).data,
    withEnv({ relativePath: "frontend/.env.production" }).data,
  ];

  for (const incoming of variants) {
    const result = mergeBackupData(current, incoming);
    assert.equal(result.added, 1);
    assert.equal(result.conflicts, 0);
  }
});

test("Backup merge detects ENV conflicts without overwriting", () => {
  const { data, item } = withEnv();
  const conflict = withEnv({
    rawContent: sampleEnv.replace("ToolNet", "Other"),
  }).data;

  const result = mergeBackupData(data, conflict);
  assert.equal(result.added, 0);
  assert.equal(result.conflicts, 1);

  const preserved = result.data.items.find(
    (entry) => entry.id === item.id,
  ) as EnvironmentItem;
  assert.equal(preserved.rawContent, sampleEnv);
});

test("Encrypted backup and master password rotation preserve ENV bytes", async () => {
  const created = await createdPromise;
  const { data } = withEnv();
  const envelope = await sealVault(
    created.session,
    data,
  );
  const serialized = JSON.stringify(
    createBackup(envelope),
  );

  for (const secret of [
    PASSWORD,
    "synthetic-test-token",
    "libsql://example.invalid",
  ]) {
    assert.equal(serialized.includes(secret), false);
  }

  const restored = await unlockVault(
    PASSWORD,
    parseBackup(serialized).envelope,
  );
  assert.deepEqual(restored.data, data);

  const rotated = await rekeyVault(
    restored.data,
    NEW_PASSWORD,
  );
  const reopened = await unlockVault(
    NEW_PASSWORD,
    rotated.envelope,
  );
  assert.deepEqual(reopened.data, data);
  assert.notEqual(
    rotated.session.salt,
    created.session.salt,
  );
});

test("V1/V2 migration refuses to downgrade a vault with ENV items", () => {
  const { data } = withEnv();
  assert.equal(downgradeToV1(data), null);
  assert.throws(() => resolveStoredData(data, 1));
  assert.deepEqual(migrateVaultData(data), data);
  assert.deepEqual(
    migrateVaultData({ version: 1, items: [account] }),
    { version: 2, items: [account] },
  );
});

test("Validation rejects oversized ENV and unsafe fields without truncation", () => {
  const { item } = withEnv();

  assert.throws(() =>
    validateVaultItem({
      ...item,
      rawContent: "x".repeat(MAX_ENV_FILE_BYTES + 1),
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      filename: "../.env",
      relativePath: "",
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      environment: "invalid" as never,
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      variables: [{ key: "X", value: "y" }],
      rawContent: "x".repeat(MAX_ENV_FILE_BYTES + 1),
    }),
  );

  const oversized = "🔐".repeat(MAX_ENV_FILE_BYTES);
  assert.equal(
    utf8Bytes(oversized) > MAX_ENV_FILE_BYTES,
    true,
  );
  assert.ok(
    utf8Bytes(JSON.stringify(item)) < MAX_ITEM_BYTES,
  );
});

test("Old write clients remain blocked by protocol gating", () => {
  assert.equal(parseWriteProtocol(null), 1);
  assert.equal(minimumWriteProtocol("2"), 2);
  assert.equal(isWriteProtocolAllowed(1, 2), false);
  assert.equal(
    WRITE_PROTOCOL_HEADER,
    "x-toolnet-vault-write-protocol",
  );
});

test("Locked vault refuses ENV writes", async () => {
  const { data } = withEnv();
  const controller = createVaultController({
    read: () => data,
    write: async () => true,
    canUse: () => false,
    isBusy: () => false,
    migrateToV2: async () => true,
  });

  assert.equal(
    await controller.createItem(input),
    null,
  );
  assert.equal(
    await controller.updateItem(
      data.items[4].id,
      { rawContent: "X=1\n" },
    ),
    false,
  );
  assert.equal(
    await controller.deleteItem(data.items[4].id),
    false,
  );
  assert.equal(
    controller.getItemsByType("environment").length,
    1,
  );
});

test("Offline snapshot reads V2 ENV data but renders TOTP only", async () => {
  const created = await createdPromise;
  const { data } = withEnv();
  const envelope = await sealVault(
    created.session,
    data,
  );
  const snapshot = {
    version: 1 as const,
    savedAt: 100,
    vault: {
      id: "primary" as const,
      revision: 1,
      updatedAt: 100,
      envelope,
    },
  };

  assert.doesNotThrow(() =>
    validateSnapshot(snapshot),
  );
  const session = await unlockVault(
    PASSWORD,
    snapshot.vault.envelope,
  );
  const normalized = migrateVaultData(session.data);
  assert.equal(
    normalized.items.some(
      (entry) => entry.type === "environment",
    ),
    true,
  );
  assert.equal(getTotpItems(normalized).length, 1);
  assert.equal(
    JSON.stringify(snapshot).includes(
      "synthetic-test-token",
    ),
    false,
  );
});

test("UI and offline source keep ENV plaintext gated and avoid unsafe APIs", () => {
  const detail = readFileSync(
    "src/modules/environment/components/environment-detail.tsx",
    "utf8",
  );
  for (const marker of [
    "canUse()",
    "VariablesEditor",
    "RawEditor",
    "useItemForm",
  ]) {
    assert.ok(
      detail.includes(marker),
      `Missing ENV detail marker ${marker}`,
    );
  }
  const lifecycle = readFileSync("src/components/vault/private-item-ui.tsx", "utf8");
  const form = readFileSync("src/components/vault/item-form.tsx", "utf8");
  assert.ok(lifecycle.includes("visibilitychange"));
  assert.ok(lifecycle.includes("pagehide"));
  assert.ok(form.includes("window.confirm"));
  assert.ok(form.includes("useCloseOnBackground(dismiss)"));

  const files = [
    "src/modules/environment/components/environment-list.tsx",
    "src/modules/environment/components/environment-form.tsx",
    "src/modules/environment/components/environment-detail.tsx",
    "src/modules/environment/components/environment-compare.tsx",
    "src/modules/environment/utils/env-parser.ts",
    "src/components/vault/item-form.tsx",
    "src/components/vault/item-detail.tsx",
  ];
  for (const path of files) {
    const source = readFileSync(path, "utf8");
    for (const forbidden of [
      "localStorage",
      "sessionStorage",
      "indexedDB",
      "fetch(",
      "console.log",
      "dangerouslySetInnerHTML",
      "child_process",
      "eval(",
    ]) {
      assert.equal(
        source.includes(forbidden),
        false,
        `${path} must not use ${forbidden}`,
      );
    }
  }

  const offline = readFileSync(
    "src/pwa/offline.ts",
    "utf8",
  );
  assert.ok(offline.includes("getTotpItems"));
  assert.equal(
    /rawContent|DATABASE_TOKEN|process\.env/i.test(
      offline,
    ),
    false,
  );

  const worker = readFileSync(
    "src/pwa/service-worker.txt",
    "utf8",
  );
  assert.ok(worker.includes("__BUILD_VERSION__"));
  assert.ok(worker.includes("ENV items"));
});
