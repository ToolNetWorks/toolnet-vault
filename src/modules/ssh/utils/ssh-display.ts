import type {
  SshArchitecture,
  SshAuthMethod,
  SshBillingCycle,
  SshItem,
} from "@/core/vault/schema/types";

import {
  formatTimestamp,
} from "@/modules/passwords/utils/password-display";

export type SshItemInput = Omit<
  SshItem,
  "id" | "createdAt" | "updatedAt"
>;

export const SSH_AUTH_METHODS: readonly SshAuthMethod[] = [
  "password",
  "ssh_key",
  "both",
];

export const SSH_ARCHITECTURES: readonly SshArchitecture[] = [
  "x86_64",
  "arm64",
];

export const SSH_BILLING_CYCLES: readonly SshBillingCycle[] = [
  "monthly",
  "quarterly",
  "yearly",
  "custom",
];

export function emptySshInput(): SshItemInput {
  return {
    type: "ssh",
    title: "",
    serverName: "",
    host: "",
    hostname: "",
    ipv4: "",
    ipv6: "",
    port: 22,
    username: "root",
    password: "",
    authMethod: "password",
    privateKey: "",
    publicKey: "",
    passphrase: "",
    keyLabel: "",
    knownHostFingerprint: "",
    provider: "",
    region: "",
    datacenter: "",
    operatingSystem: "",
    osVersion: "",
    serverId: "",
    dashboardUrl: "",
    cpu: "",
    ram: "",
    storage: "",
    bandwidth: "",
    trafficLimit: "",
    architecture: "x86_64",
    instanceType: "",
    registeredAt: "",
    expiresAt: "",
    nextRenewalAt: "",
    price: undefined,
    currency: "VND",
    billingCycle: "monthly",
    autoRenew: false,
    billingNotes: "",
    serverStatus: "",
    notes: "",
    category: "",
    project: "",
    tags: [],
    favorite: false,
  };
}

export function sshTitle(item: SshItem): string {
  return (
    item.serverName ||
    item.title ||
    item.host ||
    "Máy chủ"
  );
}

export function authMethodLabel(
  method: SshAuthMethod | undefined,
): string {
  switch (method) {
    case "password":
      return "Password";
    case "ssh_key":
      return "SSH Key";
    case "both":
      return "Password + SSH Key";
    default:
      return "Chưa xác định";
  }
}

export function architectureLabel(
  value: SshArchitecture | undefined,
): string {
  return value ?? "—";
}

export function billingCycleLabel(
  value: SshBillingCycle | undefined,
): string {
  switch (value) {
    case "monthly":
      return "Hàng tháng";
    case "quarterly":
      return "Hàng quý";
    case "yearly":
      return "Hàng năm";
    case "custom":
      return "Tùy chỉnh";
    default:
      return "—";
  }
}

export function toNewSshInput(
  item: SshItem,
): SshItemInput {
  return {
    type: "ssh",
    title: item.title,
    serverName: item.serverName,
    host: item.host,
    hostname: item.hostname,
    ipv4: item.ipv4,
    ipv6: item.ipv6,
    port: item.port,
    username: item.username,
    password: item.password,
    authMethod: item.authMethod,
    privateKey: item.privateKey,
    publicKey: item.publicKey,
    passphrase: item.passphrase,
    keyLabel: item.keyLabel,
    knownHostFingerprint: item.knownHostFingerprint,
    provider: item.provider,
    region: item.region,
    datacenter: item.datacenter,
    operatingSystem: item.operatingSystem,
    osVersion: item.osVersion,
    serverId: item.serverId,
    dashboardUrl: item.dashboardUrl,
    cpu: item.cpu,
    ram: item.ram,
    storage: item.storage,
    bandwidth: item.bandwidth,
    trafficLimit: item.trafficLimit,
    architecture: item.architecture,
    instanceType: item.instanceType,
    registeredAt: item.registeredAt,
    expiresAt: item.expiresAt,
    nextRenewalAt: item.nextRenewalAt,
    price: item.price,
    currency: item.currency,
    billingCycle: item.billingCycle,
    autoRenew: item.autoRenew,
    billingNotes: item.billingNotes,
    serverStatus: item.serverStatus,
    notes: item.notes,
    category: item.category,
    project: item.project,
    tags: [...item.tags],
    favorite: item.favorite,
  };
}

export { formatTimestamp };
