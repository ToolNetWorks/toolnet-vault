import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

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
} from "../src/core/vault/validation/validate";

import {
  countByType,
  getTotpItems,
  searchItems,
} from "../src/core/vault/selectors/selectors";

import {
  validateSnapshot,
} from "../src/core/storage/offline-snapshot";

import {
  MAX_SECRET_BYTES,
  MAX_SSH_KEY_BYTES,
  MAX_PORT,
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
  PasswordItem,
  SshItem,
  VaultDataV2,
} from "../src/core/vault/schema/types";

import {
  SSH_PROVIDER_PRESETS,
  SSH_PROVIDER_GROUPS,
  isPresetProvider,
  providerMark,
} from "../src/modules/ssh/utils/ssh-providers";

import {
  SSH_OPERATING_SYSTEMS,
  isPresetOperatingSystem,
} from "../src/modules/ssh/utils/ssh-operating-systems";

import {
  authMethodLabel,
  emptySshInput,
  toNewSshInput,
  type SshItemInput,
} from "../src/modules/ssh/utils/ssh-display";

import {
  buildSshCommand,
  isIPv4,
  isIPv6,
  isHostname,
  isValidHost,
  isValidUsername,
  isValidPort,
  isValidIdentityPath,
  trySshCommand,
  validateSshCommandInput,
} from "../src/modules/ssh/utils/ssh-command";

import {
  buildSshConfig,
  isValidAlias,
  sshConfigFilename,
  trySshConfig,
  validateSshConfigInput,
} from "../src/modules/ssh/utils/ssh-config";

import {
  validateKeyText,
  readKeyFile,
  detectKeyFormat,
  isPrivateKeyFormat,
  isPublicKeyFormat,
  keyFormatLabel,
  sshPublicFingerprint,
} from "../src/modules/ssh/utils/ssh-key-validation";

import {
  renewalStatus,
  renewalLabel,
  renewalDate,
  daysUntil,
  isRenewalSoon,
  DAY,
  HOUR,
} from "../src/modules/ssh/utils/ssh-renewal";

import {
  SSH_CURRENCIES,
  normalizedMonthly,
  totalByCurrency,
  costByProvider,
  costByProject,
  formatCost,
} from "../src/modules/ssh/utils/ssh-cost";

import {
  DEFAULT_SSH_FILTERS,
  filterSsh,
  sortSsh,
  sshSearchableText,
  sshProviders,
  sshProjects,
  sshRegions,
  sshOperatingSystems,
} from "../src/modules/ssh/utils/ssh-search";

const PASSWORD = "Synthetic-Ssh-Password-2026";
const NEW_PASSWORD = "Synthetic-Ssh-Password-Rotated-2026";
const createdPromise = createVault(PASSWORD);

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

const publicBlob = Buffer.from(
  "synthetic-ed25519-public-blob",
).toString("base64");
const publicKey = `ssh-ed25519 ${publicBlob} synthetic@sample`;

const input: SshItemInput = {
  type: "ssh",
  title: "Production web server",
  serverName: "web-01",
  host: "203.0.113.10",
  hostname: "web-01.synthetic.invalid",
  ipv4: "203.0.113.10",
  ipv6: "2001:db8::10",
  port: 2222,
  username: "deploy",
  password: "  Synthesized·SSH·password!  ",
  authMethod: "both",
  privateKey:
    "-----BEGIN OPENSSH PRIVATE KEY-----\n" +
    "  first line with spaces  \n" +
    "second·line\n" +
    "-----END OPENSSH PRIVATE KEY-----\n",
  publicKey,
  passphrase: "  pass phrase · 2026  ",
  keyLabel: "deploy-key",
  knownHostFingerprint: "SHA256:synthetic-host",
  provider: "Hetzner",
  region: "eu-central",
  datacenter: "FSN1-DC14",
  operatingSystem: "Ubuntu",
  osVersion: "24.04",
  serverId: "srv-synthetic-1",
  dashboardUrl: "https://console.example.invalid/server/srv-synthetic-1",
  cpu: "4 vCPU",
  ram: "8 GB",
  storage: "160 GB NVMe",
  bandwidth: "1 Gbps",
  trafficLimit: "20 TB",
  architecture: "x86_64",
  instanceType: "CX21",
  registeredAt: "2026-01-01",
  expiresAt: "2027-01-01",
  nextRenewalAt: "2027-01-01",
  price: 120000,
  currency: "VND",
  billingCycle: "monthly",
  autoRenew: true,
  billingNotes: "Synthetic billing note",
  serverStatus: "running (user declared)",
  notes: "Synthetic secure note",
  category: "Hosting & Cloud",
  project: "ToolNet Vault",
  tags: ["ssh", "production"],
  favorite: false,
};

function base(): VaultDataV2 {
  return {
    version: 2,
    items: [account, passwordItem, apiKeyItem],
  };
}

function withSsh(
  overrides: Partial<SshItemInput> = {},
): { data: VaultDataV2; item: SshItem } {
  const data = createItem(base(), {
    ...input,
    ...overrides,
  });

  return {
    data,
    item: data.items.find(
      (entry) => entry.type === "ssh",
    ) as SshItem,
  };
}

test("Creates an SSH item without touching TOTP, password or API key data", () => {
  const { data, item } = withSsh();

  assert.equal(data.items.length, 4);
  assert.deepEqual(data.items.slice(0, 3), [
    account,
    passwordItem,
    apiKeyItem,
  ]);
  assert.equal(item.type, "ssh");
  assert.equal(item.serverName, input.serverName);
  assert.equal(item.port, 2222);
  assert.equal(item.authMethod, "both");
  assert.equal(item.architecture, "x86_64");
  assert.equal(item.price, 120000);
  validateVaultItem(item);
});

test("Default SSH input suggests root and port 22", () => {
  const empty = emptySshInput();
  assert.equal(empty.username, "root");
  assert.equal(empty.port, 22);
  assert.equal(empty.authMethod, "password");
  assert.equal(empty.billingCycle, "monthly");
  assert.doesNotThrow(() =>
    validateVaultItem({
      ...empty,
      title: "Máy chủ mới",
      serverName: "new-server",
      host: "203.0.113.10",
      id: "draft",
      createdAt: 0,
      updatedAt: 0,
    }),
  );
});

test("Edits preserve multiline keys, surrounding spaces and Unicode", () => {
  const { data, item } = withSsh();
  const multiline =
    "-----BEGIN RSA PRIVATE KEY-----\n" +
    "  Ünicode · line one  \n\tline two\n" +
    "-----END RSA PRIVATE KEY-----\n";

  const next = updateItem(
    data,
    item.id,
    {
      privateKey: multiline,
      passphrase: "  🔐 pass phrase  ",
      password: "  spaced password  ",
    },
    item.updatedAt + 1,
  );
  const edited = next.items.find(
    (entry) => entry.id === item.id,
  ) as SshItem;

  assert.equal(edited.privateKey, multiline);
  assert.equal(edited.passphrase, "  🔐 pass phrase  ");
  assert.equal(edited.password, "  spaced password  ");
  assert.equal(edited.createdAt, item.createdAt);
  assert.ok(edited.updatedAt >= item.updatedAt);
});

test("Deletes only the SSH item and toggles favorite through the revision path", () => {
  const { data, item } = withSsh();
  const favorited = toggleFavorite(data, item.id, 100);
  const target = favorited.items.find(
    (entry) => entry.id === item.id,
  ) as SshItem;
  assert.equal(target.favorite, true);

  const removed = deleteItem(favorited, item.id);
  assert.equal(removed.items.length, 3);
  assert.equal(
    removed.items.some((entry) => entry.id === item.id),
    false,
  );
  assert.deepEqual(removed.items.slice(0, 3), [
    account,
    passwordItem,
    apiKeyItem,
  ]);
});

test("Duplicates get a new id and keep credentials and metadata", () => {
  const { data, item } = withSsh();
  const duplicateInput = toNewSshInput(item);
  assert.equal(
    Object.hasOwn(duplicateInput, "id"),
    false,
  );

  const duplicated = createItem(data, {
    ...duplicateInput,
    title: `${item.title} (bản sao)`,
    serverName: `${item.serverName} (bản sao)`,
  });
  const copy = duplicated.items.find(
    (entry) =>
      entry.type === "ssh" &&
      entry.title.endsWith("(bản sao)"),
  ) as SshItem;

  assert.notEqual(copy.id, item.id);
  assert.equal(copy.privateKey, item.privateKey);
  assert.equal(copy.passphrase, item.passphrase);
  assert.equal(copy.password, item.password);
  assert.equal(copy.price, item.price);
  assert.deepEqual(copy.tags, item.tags);
  assert.equal(duplicated.items.length, 5);
});

test("Provider and OS presets are local and allow custom values", () => {
  for (const name of [
    "AWS EC2",
    "Google Cloud",
    "Microsoft Azure",
    "Oracle Cloud",
    "DigitalOcean",
    "Vultr",
    "Linode",
    "Hetzner",
    "OVHcloud",
    "Contabo",
    "Hostinger",
    "Alibaba Cloud",
    "Tencent Cloud",
    "VPS Việt Nam",
    "Dedicated Server",
    "Self-hosted",
    "Custom Provider",
  ]) {
    assert.ok(
      SSH_PROVIDER_PRESETS.some(
        (preset) => preset.name === name,
      ),
    );
    assert.equal(isPresetProvider(name), true);
  }
  assert.equal(SSH_PROVIDER_GROUPS.length, 3);
  assert.ok(providerMark("Hetzner"));

  for (const os of [
    "Ubuntu",
    "Debian",
    "AlmaLinux",
    "Rocky Linux",
    "CentOS",
    "Fedora",
    "Arch Linux",
    "Alpine Linux",
    "Windows Server",
    "FreeBSD",
    "Custom OS",
  ]) {
    assert.ok(SSH_OPERATING_SYSTEMS.includes(os));
    assert.equal(isPresetOperatingSystem(os), true);
  }

  withSsh({
    provider: "Nhà cung cấp tùy chỉnh · Private Cloud",
    operatingSystem: "Custom OS",
    osVersion: "custom 14.2",
  });
  assert.equal(
    authMethodLabel("both"),
    "Password + SSH Key",
  );
});

test("Validates IPv4, IPv6, hostname, username and port", () => {
  assert.equal(isIPv4("203.0.113.10"), true);
  assert.equal(isIPv4("256.0.0.1"), false);
  assert.equal(isIPv4("01.2.3.4"), false);
  assert.equal(isIPv6("2001:db8::1"), true);
  assert.equal(isIPv6("[2001:db8::1]"), true);
  assert.equal(isIPv6("::1"), true);
  assert.equal(isIPv6("::"), true);
  assert.equal(isIPv6("2001:db8:::1"), false);
  assert.equal(isIPv6("2001:db8::zz"), false);
  assert.equal(isHostname("web-01.synthetic.invalid"), true);
  assert.equal(isHostname("-bad.example.invalid"), false);
  assert.equal(isHostname("bad_.example.invalid"), false);
  assert.equal(isValidHost("203.0.113.10"), true);
  assert.equal(isValidHost("2001:db8::1"), true);
  assert.equal(isValidUsername("deploy"), true);
  assert.equal(isValidUsername("root-user_1"), true);
  assert.equal(isValidUsername("-root"), false);
  assert.equal(isValidUsername("bad user"), false);
  assert.equal(isValidPort(1), true);
  assert.equal(isValidPort(MAX_PORT), true);
  assert.equal(isValidPort(0), false);
  assert.equal(isValidPort(MAX_PORT + 1), false);
  assert.equal(isValidPort(22.5), false);
  assert.equal(isValidIdentityPath("~/.ssh/server-key"), true);
  assert.equal(isValidIdentityPath("--config"), false);
});

test("Generates SSH commands for IPv4, custom port and IPv6", () => {
  const { item } = withSsh();
  assert.equal(
    buildSshCommand({
      host: item.host,
      port: 22,
      username: "root",
    }),
    "ssh root@203.0.113.10",
  );
  assert.equal(
    buildSshCommand({
      host: item.host,
      port: 2222,
      username: "deploy",
    }),
    "ssh -p 2222 deploy@203.0.113.10",
  );
  assert.equal(
    buildSshCommand({
      host: "2001:db8::1",
      port: 22,
      username: "root",
      identityFile: "~/.ssh/server-key",
    }),
    "ssh -i ~/.ssh/server-key root@[2001:db8::1]",
  );
});

test("Blocks shell injection and never embeds credentials in commands", async () => {
  const { item } = withSsh();

  for (const host of [
    "203.0.113.10; rm -rf /",
    "host\nssh root@evil",
    "host --option",
    "$(id)",
    "`id`",
  ]) {
    assert.equal(
      trySshCommand({
        host,
        port: 22,
        username: "root",
      }),
      null,
    );
  }

  for (const username of [
    "root\nrm -rf /",
    "-oStrictHostKeyChecking=no",
    "root;id",
  ]) {
    assert.equal(
      trySshCommand({
        host: "203.0.113.10",
        port: 22,
        username,
      }),
      null,
    );
  }

  assert.match(
    validateSshCommandInput({
      host: "203.0.113.10",
      port: 22,
      username: "root",
      identityFile: "~/.ssh/key\nssh evil",
    }) ?? "",
    /IdentityFile/,
  );

  const command = buildSshCommand({
    host: item.host,
    port: item.port,
    username: item.username,
  });
  for (const secret of [
    item.password,
    item.privateKey,
    item.passphrase,
  ]) {
    assert.equal(command.includes(secret), false);
  }
  assert.equal(command.includes("sshpass"), false);
  assert.equal(
    command.includes("StrictHostKeyChecking"),
    false,
  );
});

test("Generates OpenSSH config with alias, identity and timeouts", () => {
  const config = buildSshConfig({
    host: "203.0.113.10",
    port: 22,
    username: "root",
    alias: "toolnet-server",
    identityFile: "~/.ssh/toolnet-server",
    serverAliveInterval: 60,
    connectTimeout: 10,
  });

  assert.equal(
    config,
    [
      "Host toolnet-server",
      "    HostName 203.0.113.10",
      "    User root",
      "    Port 22",
      "    IdentityFile ~/.ssh/toolnet-server",
      "    ServerAliveInterval 60",
      "    ConnectTimeout 10",
    ].join("\n"),
  );

  const ipv6 = buildSshConfig({
    host: "[2001:db8::1]",
    port: 22,
    username: "root",
    alias: "ipv6-host",
  });
  assert.match(
    ipv6,
    /    HostName 2001:db8::1\n/,
  );
  assert.equal(
    sshConfigFilename("toolnet-server"),
    "toolnet-server.config",
  );
});

test("Blocks SSH config injection and dangerous directives", () => {
  for (const alias of [
    "good\nProxyCommand nc evil 22",
    "Match all",
    "Include ~/.ssh/other",
    "-bad",
    "bad alias",
  ]) {
    assert.equal(isValidAlias(alias), false);
    assert.equal(
      trySshConfig({
        host: "203.0.113.10",
        port: 22,
        username: "root",
        alias,
      }),
      null,
    );
  }

  assert.match(
    validateSshConfigInput({
      host: "203.0.113.10",
      port: 22,
      username: "root",
      alias: "safe-host",
      identityFile: "~/.ssh/key\nLocalCommand id",
    }) ?? "",
    /IdentityFile/,
  );

  const config = buildSshConfig({
    host: "203.0.113.10",
    port: 22,
    username: "root",
    alias: "safe-host",
  });
  for (const directive of [
    "ProxyCommand",
    "LocalCommand",
    "Match",
    "Include",
  ]) {
    assert.equal(config.includes(directive), false);
  }
});

test("Preserves multiline keys and rejects oversized or invalid key files", async () => {
  const { item } = withSsh();
  const validated = validateKeyText(item.privateKey);
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.equal(validated.bytes > 0, true);
  }
  assert.equal(
    validateKeyText("x".repeat(MAX_SSH_KEY_BYTES + 1)).ok,
    false,
  );
  assert.equal(
    validateKeyText("bad\u0000key").ok,
    false,
  );

  const file = new File(
    [item.privateKey],
    "server-key",
    { type: "text/plain" },
  );
  const imported = await readKeyFile(file);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.text, item.privateKey);
  }

  const oversized = new File(
    ["x".repeat(MAX_SSH_KEY_BYTES + 1)],
    "huge.pem",
  );
  const rejected = await readKeyFile(oversized);
  assert.equal(rejected.ok, false);

  const empty = new File([], "empty.pem");
  assert.equal((await readKeyFile(empty)).ok, false);
});

test("Detects key formats and computes SHA-256 public key fingerprints locally", async () => {
  const cases: [string, string][] = [
    [
      "-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----",
      "openssh-private",
    ],
    [
      "-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----",
      "rsa-private",
    ],
    [
      "-----BEGIN EC PRIVATE KEY-----\nabc\n-----END EC PRIVATE KEY-----",
      "ec-private",
    ],
    [
      "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----",
      "pkcs8-private",
    ],
    [
      "-----BEGIN ENCRYPTED PRIVATE KEY-----\nabc\n-----END ENCRYPTED PRIVATE KEY-----",
      "encrypted-private",
    ],
    [publicKey, "ed25519-public"],
    [
      `ssh-rsa ${publicBlob} synthetic`,
      "rsa-public",
    ],
    [
      `ecdsa-sha2-nistp256 ${publicBlob} synthetic`,
      "ecdsa-public",
    ],
  ];

  for (const [value, expected] of cases) {
    assert.equal(detectKeyFormat(value), expected);
  }
  assert.ok(isPrivateKeyFormat("encrypted-private"));
  assert.ok(isPublicKeyFormat("ed25519-public"));
  assert.ok(keyFormatLabel("pkcs8-private").length > 0);

  const expected = `SHA256:${createHash("sha256")
    .update(Buffer.from(publicBlob, "base64"))
    .digest("base64url")}`;
  assert.equal(
    await sshPublicFingerprint(publicKey),
    expected,
  );
  assert.equal(
    await sshPublicFingerprint(
      "-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----",
    ),
    null,
  );
  assert.equal(
    await sshPublicFingerprint(
      `ssh-ed25519 not-base64 synthetic`,
    ),
    null,
  );
});

test("Tracks renewal entirely from user supplied dates", () => {
  const now = Date.parse("2026-06-01T00:00:00Z");
  const at = (milliseconds: number) =>
    new Date(now + milliseconds).toISOString();

  assert.equal(renewalStatus("", now), "none");
  assert.equal(
    renewalStatus("not-a-date", now),
    "none",
  );
  assert.equal(
    renewalStatus(at(31 * DAY), now),
    "valid",
  );
  assert.equal(
    renewalStatus(at(30 * DAY), now),
    "expiring-30",
  );
  assert.equal(
    renewalStatus(at(7 * DAY), now),
    "expiring-7",
  );
  assert.equal(
    renewalStatus(at(HOUR), now),
    "expiring-24h",
  );
  assert.equal(
    renewalStatus(at(-1), now),
    "expired",
  );
  assert.equal(
    isRenewalSoon(renewalStatus(at(HOUR), now)),
    true,
  );
  assert.equal(
    isRenewalSoon(renewalStatus(at(31 * DAY), now)),
    false,
  );
  assert.equal(
    renewalLabel(renewalStatus(at(-1), now)),
    "Đã hết hạn",
  );
  assert.equal(
    daysUntil(at(2 * DAY), now),
    2,
  );

  const { item } = withSsh();
  assert.equal(
    renewalDate(item),
    item.nextRenewalAt,
  );
  assert.equal(
    renewalDate({ ...item, nextRenewalAt: "" }),
    item.expiresAt,
  );
});

test("Manages cost per currency without summing different currencies", () => {
  const { item } = withSsh();
  const usd = withSsh({
    title: "USD server",
    provider: "Vultr",
    project: "Other",
    price: 10,
    currency: "USD",
    billingCycle: "yearly",
  }).item;
  const custom = withSsh({
    title: "Custom billing",
    price: 500,
    currency: "USD",
    billingCycle: "custom",
  }).item;

  assert.deepEqual(normalizedMonthly(item), {
    amount: 120000,
    currency: "VND",
  });
  assert.equal(
    normalizedMonthly(usd)?.amount,
    10 / 12,
  );
  assert.equal(normalizedMonthly(custom), null);

  const totals = totalByCurrency([
    item,
    usd,
    custom,
  ]);
  assert.equal(totals.length, 2);
  assert.deepEqual(
    totals.map((group) => group.currency).sort(),
    ["USD", "VND"],
  );
  assert.equal(
    totals.find((group) => group.currency === "VND")?.total,
    120000,
  );

  const providers = costByProvider([item, usd]);
  assert.equal(providers.length, 2);
  assert.equal(
    providers.some(
      (group) =>
        group.key === "Hetzner" &&
        group.currency === "VND",
    ),
    true,
  );

  const projects = costByProject([item, usd]);
  assert.equal(projects.length, 2);
  assert.equal(
    formatCost(120000, "VND").includes("120"),
    true,
  );
  assert.equal(formatCost(1, ""), "—");
  assert.deepEqual(SSH_CURRENCIES, ["VND", "USD", "EUR"]);
});

test("Searches and filters SSH metadata but never secrets", () => {
  const { data, item } = withSsh();
  const text = sshSearchableText(item);

  for (const term of [
    "web-01",
    "203.0.113.10",
    "2001:db8::10",
    "deploy",
    "hetzner",
    "eu-central",
    "ubuntu",
    "toolnet vault",
    "production",
  ]) {
    assert.ok(text.includes(term));
  }
  for (const secret of [
    item.password,
    item.privateKey,
    item.passphrase,
  ]) {
    assert.equal(text.includes(secret), false);
  }

  const totpItems = getTotpItems(data);
  assert.equal(totpItems.length, 1);

  assert.equal(
    filterSsh([item], DEFAULT_SSH_FILTERS, 0).length,
    1,
  );
  assert.equal(
    filterSsh(
      [item],
      { ...DEFAULT_SSH_FILTERS, provider: "Vultr" },
      0,
    ).length,
    0,
  );
  assert.equal(
    filterSsh(
      [item],
      {
        ...DEFAULT_SSH_FILTERS,
        authMethod: "ssh_key",
      },
      0,
    ).length,
    0,
  );
  assert.equal(
    filterSsh(
      [item],
      {
        ...DEFAULT_SSH_FILTERS,
        favoriteOnly: true,
      },
      0,
    ).length,
    0,
  );
  assert.equal(
    filterSsh(
      [item],
      {
        ...DEFAULT_SSH_FILTERS,
        renewal: "valid",
      },
      Date.parse("2026-01-01T00:00:00Z"),
    ).length,
    1,
  );

  assert.deepEqual(
    sortSsh(
      [item, { ...item, id: "second", title: "alpha" }],
      "title-asc",
    ).map((entry) => entry.title),
    ["alpha", item.title],
  );
  assert.deepEqual(sshProviders([item]), ["Hetzner"]);
  assert.deepEqual(sshProjects([item]), ["ToolNet Vault"]);
  assert.deepEqual(sshRegions([item]), ["eu-central"]);
  assert.deepEqual(sshOperatingSystems([item]), ["Ubuntu"]);
});

test("Mixed-type vault keeps every item searchable and counted", () => {
  const { data } = withSsh();
  const counts = countByType(data);

  assert.equal(counts.totp, 1);
  assert.equal(counts.password, 1);
  assert.equal(counts.api_key, 1);
  assert.equal(counts.ssh, 1);

  const found = searchItems(data, "2001:db8::10");
  assert.equal(found.length, 1);
  assert.equal(found[0].type, "ssh");
  assert.equal(
    searchItems(data, input.password).length,
    0,
  );
});

test("Backup merge keeps SSH accounts distinct by host, port and username", () => {
  const current = withSsh().data;
  const sameIpDifferentUser = withSsh({
    title: "Second account",
    username: "root",
    password: "another-password",
  }).data;
  const sameIpDifferentPort = withSsh({
    title: "Alternate port",
    port: 2200,
    password: "another-password",
  }).data;

  for (const incoming of [
    sameIpDifferentUser,
    sameIpDifferentPort,
  ]) {
    const result = mergeBackupData(current, incoming);
    assert.equal(result.added, 1);
    assert.equal(result.conflicts, 0);
    assert.equal(result.duplicates, 3);
  }
});

test("Backup merge detects SSH credential conflicts without overwriting", () => {
  const { data, item } = withSsh();
  const conflict = withSsh({ password: "different-password" }).data;
  const result = mergeBackupData(data, conflict);

  assert.equal(result.added, 0);
  assert.equal(result.conflicts, 1);
  const preserved = result.data.items.find(
    (entry) => entry.id === item.id,
  ) as SshItem;
  assert.equal(preserved.password, input.password);
  assert.equal(
    preserved.privateKey,
    input.privateKey,
  );

  const duplicate = mergeBackupData(data, data);
  assert.equal(duplicate.added, 0);
  assert.equal(duplicate.duplicates, 4);
  assert.equal(duplicate.conflicts, 0);
});

test("Encrypted backup preserves SSH fields and rotation keeps data", async () => {
  const created = await createdPromise;
  const { data } = withSsh();
  const envelope = await sealVault(created.session, data);
  const backup = createBackup(envelope);
  const serialized = JSON.stringify(backup);

  for (const secret of [
    PASSWORD,
    input.password,
    input.privateKey,
    input.passphrase,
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
  await assert.rejects(
    unlockVault(PASSWORD, rotated.envelope),
  );
});

test("V1/V2 migration refuses to downgrade a vault containing SSH", () => {
  const { data } = withSsh();

  assert.equal(downgradeToV1(data), null);
  assert.throws(() =>
    resolveStoredData(data, 1),
  );
  assert.deepEqual(migrateVaultData(data), data);
  assert.deepEqual(
    migrateVaultData({ version: 1, items: [account] }),
    { version: 2, items: [account] },
  );
});

test("Schema validation rejects unsafe SSH fields without truncation", () => {
  const { item } = withSsh();

  assert.throws(() =>
    validateVaultItem({ ...item, port: 0 }),
  );
  assert.throws(() =>
    validateVaultItem({ ...item, port: 22.2 }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      dashboardUrl: "javascript:alert(1)",
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      dashboardUrl: "https://user:pass@example.invalid",
    }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      authMethod: "magic",
    }),
  );
  assert.throws(() =>
    validateVaultItem({ ...item, price: -1 }),
  );
  assert.throws(() =>
    validateVaultItem({
      ...item,
      billingCycle: "weekly",
    }),
  );

  const oversized = {
    ...item,
    password: "x".repeat(MAX_SECRET_BYTES + 1),
  };
  assert.throws(() =>
    validateVaultItem(oversized),
  );
  assert.equal(
    oversized.password.length,
    MAX_SECRET_BYTES + 1,
  );

  const oldItem = {
    type: "ssh",
    title: "Old SSH item",
    serverName: "old",
    host: "192.0.2.1",
    port: 22,
    username: "root",
    password: "",
    privateKey: "",
    publicKey: "",
    passphrase: "",
    provider: "",
    region: "",
    notes: "",
    category: "",
    project: "",
    tags: [],
    favorite: false,
    createdAt: 1,
    updatedAt: 2,
  };
  assert.doesNotThrow(() =>
    validateVaultItem(oldItem),
  );
});

test("Old write clients are rejected while V2 protocol is required", () => {
  assert.equal(parseWriteProtocol(null), 1);
  assert.equal(minimumWriteProtocol(undefined), 0);
  assert.equal(minimumWriteProtocol("2"), 2);
  assert.equal(
    isWriteProtocolAllowed(1, 2),
    false,
  );
  assert.equal(
    isWriteProtocolAllowed(2, 2),
    true,
  );
  assert.equal(
    WRITE_PROTOCOL_HEADER,
    "x-toolnet-vault-write-protocol",
  );
});

test("Locked vault refuses SSH writes and secret copies", async () => {
  const { data } = withSsh();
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
      data.items[3].id,
      { title: "blocked" },
    ),
    false,
  );
  assert.equal(
    await controller.deleteItem(data.items[3].id),
    false,
  );
  assert.equal(
    await controller.toggleFavorite(data.items[3].id),
    false,
  );
  assert.equal(
    controller.getItemsByType("ssh").length,
    1,
  );
});

test("Offline snapshot reads V2 SSH data but renders TOTP only", async () => {
  const created = await createdPromise;
  const { data } = withSsh();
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
      (entry) => entry.type === "ssh",
    ),
    true,
  );
  const offlineTotp = getTotpItems(normalized);
  assert.equal(offlineTotp.length, 1);
  assert.equal(offlineTotp[0].issuer, account.issuer);
  assert.equal(
    JSON.stringify(snapshot).includes(input.privateKey),
    false,
  );
});

test("UI and offline source keep secrets masked and avoid storage or network", () => {
  const detail = readFileSync(
    "src/modules/ssh/components/ssh-detail.tsx",
    "utf8",
  );
  for (const marker of [
    "SecretField",
    "ItemDetail",
    "canUse()",
    "trySshCommand",
    "trySshConfig",
  ]) {
    assert.ok(
      detail.includes(marker),
      `Missing SSH detail marker ${marker}`,
    );
  }
  const secret = readFileSync("src/components/vault/secret-field.tsx", "utf8");
  const lifecycle = readFileSync("src/components/vault/private-item-ui.tsx", "utf8");
  assert.ok(secret.includes("useCloseOnBackground"));
  assert.ok(lifecycle.includes("visibilitychange"));
  assert.ok(lifecycle.includes("pagehide"));
  for (const marker of [
    "sshpass",
    "StrictHostKeyChecking=no",
    "ProxyCommand",
    "LocalCommand",
  ]) {
    assert.equal(detail.includes(marker), false);
  }

  const moduleFiles = [
    "src/modules/ssh/components/ssh-list.tsx",
    "src/modules/ssh/components/ssh-form.tsx",
    "src/modules/ssh/components/ssh-detail.tsx",
    "src/modules/ssh/components/ssh-key-import.tsx",
    "src/components/vault/item-form.tsx",
    "src/components/vault/item-detail.tsx",
  ];
  for (const path of moduleFiles) {
    const source = readFileSync(path, "utf8");
    for (const forbidden of [
      "localStorage",
      "sessionStorage",
      "indexedDB",
      "fetch(",
      "console.log",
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
    /privateKey|passphrase|apiKey|accessToken|clientSecret/i.test(
      offline,
    ),
    false,
  );
  assert.equal(
    offline.includes('getItemsByType(data, "ssh")'),
    false,
  );

  const worker = readFileSync(
    "src/pwa/service-worker.txt",
    "utf8",
  );
  assert.ok(worker.includes("__BUILD_VERSION__"));
  assert.ok(worker.includes("VPS, SSH and ENV"));
});
