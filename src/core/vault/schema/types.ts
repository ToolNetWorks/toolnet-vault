import type {
  AuthenticatorAccount,
} from "@/modules/authenticator/types";

export type VaultItemType =
  | "totp"
  | "password"
  | "api_key"
  | "ssh"
  | "environment"
  | "secure_note"
  | "recovery_codes"
  | "custom";

export interface VaultItemMetadata {
  id: string;
  title: string;
  category: string;
  project: string;
  tags: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export type TotpItem = AuthenticatorAccount & {
  title?: string;
  project?: string;
  tags?: string[];
};

export type ItemEnvironment =
  | "development"
  | "testing"
  | "staging"
  | "production"
  | "personal"
  | "custom";

export type ApiKeyAuthorizationType =
  | "bearer"
  | "basic"
  | "header"
  | "query"
  | "none"
  | "custom";

export type SshAuthMethod =
  | "password"
  | "ssh_key"
  | "both";

export type SshArchitecture =
  | "x86_64"
  | "arm64";

export type SshBillingCycle =
  | "monthly"
  | "quarterly"
  | "yearly"
  | "custom";

export interface PasswordItem
  extends VaultItemMetadata {
  type: "password";
  serviceName: string;
  websiteUrl: string;
  username: string;
  email: string;
  password: string;
  notes: string;
  totpId?: string;
}

export interface ApiKeyItem
  extends VaultItemMetadata {
  type: "api_key";
  provider: string;
  keyName: string;
  apiKey: string;
  accessToken?: string;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
  organizationId?: string;
  accountId?: string;
  baseUrl?: string;
  endpoint?: string;
  environment: ItemEnvironment;
  authorizationType?: ApiKeyAuthorizationType;
  scopes?: string;
  issuedAt?: string;
  expirationDate?: string;
  notes?: string;
  manuallyManaged?: boolean;
}

export interface SshItem
  extends VaultItemMetadata {
  type: "ssh";
  serverName: string;
  host: string;
  port: number;
  username: string;
  password: string;
  privateKey: string;
  publicKey: string;
  passphrase: string;
  provider: string;
  region: string;
  notes: string;
  hostname?: string;
  ipv4?: string;
  ipv6?: string;
  datacenter?: string;
  operatingSystem?: string;
  osVersion?: string;
  serverId?: string;
  dashboardUrl?: string;
  authMethod?: SshAuthMethod;
  keyLabel?: string;
  knownHostFingerprint?: string;
  cpu?: string;
  ram?: string;
  storage?: string;
  bandwidth?: string;
  trafficLimit?: string;
  architecture?: SshArchitecture;
  instanceType?: string;
  registeredAt?: string;
  expiresAt?: string;
  nextRenewalAt?: string;
  price?: number;
  currency?: string;
  billingCycle?: SshBillingCycle;
  autoRenew?: boolean;
  billingNotes?: string;
  serverStatus?: string;
}

export interface EnvironmentVariable {
  key: string;
  value: string;
}

export interface EnvironmentItem
  extends VaultItemMetadata {
  type: "environment";
  projectName: string;
  environment: ItemEnvironment;
  filename: string;
  variables?: EnvironmentVariable[];
  rawContent: string;
  notes: string;
  serviceName?: string;
  relativePath?: string;
}

export interface SecureNoteItem
  extends VaultItemMetadata {
  type: "secure_note";
  content: string;
  format?: "plaintext" | "markdown";
  pinned?: boolean;
}

export interface RecoveryCode {
  // Optional only for reading legacy V2 envelopes. New entries always set both.
  id?: string;
  code: string;
  used: boolean;
  usedAt?: number;
  createdAt?: number;
}

export interface RecoveryCodesItem
  extends VaultItemMetadata {
  type: "recovery_codes";
  service: string;
  account: string;
  codes: RecoveryCode[];
  notes: string;
  provider?: string;
  username?: string;
  email?: string;
  generatedAt?: string;
  passwordId?: string;
  totpId?: string;
}

export type CustomFieldType =
  | "text"
  | "secret"
  | "password"
  | "URL"
  | "email"
  | "number"
  | "multiline"
  | "date"
  | "boolean"
  | "code";

export interface CustomField {
  /** Stable identifier for the field inside an item. Legacy fields may omit it. */
  id?: string;
  key: string;
  /** Human-readable label. Legacy fields use key as their label. */
  label?: string;
  type: CustomFieldType;
  value: string;
  revealed: boolean;
  /** Whether the field should be masked in detail views. */
  sensitive?: boolean;
  /** Explicit display order. Legacy fields use their array position. */
  order?: number;
}

export interface CustomItem
  extends VaultItemMetadata {
  type: "custom";
  fields: CustomField[];
  notes: string;
  description?: string;
  templateId?: string;
}

export type VaultItem =
  | TotpItem
  | PasswordItem
  | ApiKeyItem
  | SshItem
  | EnvironmentItem
  | SecureNoteItem
  | RecoveryCodesItem
  | CustomItem;

export interface VaultDataV1 {
  version: 1;
  items: AuthenticatorAccount[];
}

export interface VaultDataV2 {
  version: 2;
  items: VaultItem[];
}

/**
 * Project metadata is encrypted with the rest of the vault. Memberships and
 * item relationships are deliberately kept as ID-only records so a
 * credential is never copied into a project.
 */
export interface Project {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color?: string;
  repositoryUrl?: string;
  websiteUrl?: string;
  favorite: boolean;
  pinned: boolean;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectMembership {
  projectId: string;
  itemId: string;
}

export const ITEM_RELATIONSHIP_TYPES = [
  "related_to",
  "authenticates",
  "recovery_for",
  "credential_for",
  "token_for",
  "environment_for",
  "hosted_on",
  "database_for",
  "depends_on",
] as const;

export type ItemRelationshipType =
  (typeof ITEM_RELATIONSHIP_TYPES)[number];

export interface ItemRelationship {
  sourceId: string;
  targetId: string;
  type: ItemRelationshipType;
}

export interface VaultDataV3 {
  version: 3;
  items: VaultItem[];
  projects: Project[];
  memberships: ProjectMembership[];
  relationships: ItemRelationship[];
  /** Paired encrypted extension; older strict clients reject it. Requires protocol 4. */
  serviceGroups?: ServiceGroup[];
  serviceMemberships?: ServiceMembership[];
}

export interface ServiceGroup {
  id: string;
  name: string;
  provider: string;
  projectIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ServiceMembership { groupId: string; itemId: string }
export type NewServiceGroup = Pick<ServiceGroup, "name" | "provider" | "projectIds">;

export type VaultData =
  | VaultDataV1
  | VaultDataV2
  | VaultDataV3;

export type VaultDataWithItems = VaultDataV2 | VaultDataV3;

export type NewProject = Omit<
  Project,
  "id" | "createdAt" | "updatedAt"
>;

export type ProjectPatch = Partial<
  Omit<Project, "id" | "createdAt">
> & { [key: string]: unknown };

export type NewVaultItem =
  | Omit<TotpItem, "id" | "createdAt" | "updatedAt">
  | Omit<PasswordItem, "id" | "createdAt" | "updatedAt">
  | Omit<ApiKeyItem, "id" | "createdAt" | "updatedAt">
  | Omit<SshItem, "id" | "createdAt" | "updatedAt">
  | Omit<EnvironmentItem, "id" | "createdAt" | "updatedAt">
  | Omit<SecureNoteItem, "id" | "createdAt" | "updatedAt">
  | Omit<RecoveryCodesItem, "id" | "createdAt" | "updatedAt">
  | Omit<CustomItem, "id" | "createdAt" | "updatedAt">;

export type VaultItemFor<T extends VaultItemType> =
  Extract<VaultItem, { type: T }>;

export const VAULT_ITEM_TYPES: readonly VaultItemType[] = [
  "totp",
  "password",
  "api_key",
  "ssh",
  "environment",
  "secure_note",
  "recovery_codes",
  "custom",
];
