import { randomBytes } from "@/core/crypto/random";
import type {
  CustomField,
  EnvironmentVariable,
  ItemEnvironment,
  RecoveryCode,
  VaultItem,
  VaultItemType,
} from "@/core/vault/schema/types";
import type { TotpAlgorithm } from "@/modules/authenticator/types";
import { validateVaultItem } from "@/core/vault/validation/validate";

export type ImportFieldValue =
  | string
  | string[]
  | boolean
  | number
  | undefined;

/** Provider-agnostic staging row. Secrets stay as raw strings until commit. */
export interface RawImportItem {
  sourceRow: number | string;
  targetType: VaultItemType | null;
  fields: Record<string, ImportFieldValue>;
  /** Stable id inside the source file, used to preserve links in one batch. */
  sourceId?: string;
  /** link name -> source id (for example { totpId: "bw-totp-1" }). */
  links?: Record<string, string>;
  unsupportedReason?: string;
  unsupportedFields?: string[];
  warnings?: string[];
}

export interface NormalizedImportItem {
  key: string;
  sourceType: string;
  sourceRow: number | string;
  targetType: VaultItemType | null;
  item: VaultItem | null;
  warnings: string[];
  validationErrors: string[];
  unsupportedFields: string[];
  duplicateStatus: "none" | "duplicate" | "conflict";
  selected: boolean;
}

export interface NormalizedBatch {
  items: NormalizedImportItem[];
  sourceType: string;
}

function newId(): string {
  return Array.from(randomBytes(16))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function text(value: ImportFieldValue): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function list(value: ImportFieldValue): string[] {
  if (Array.isArray(value)) return value.filter((entry): entry is string => typeof entry === "string");
  if (typeof value !== "string" || value.trim() === "") return [];
  return value
    .split(/[,;]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function bool(value: ImportFieldValue): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return /^(true|1|yes|có)$/i.test(text(value).trim());
}

function integer(value: ImportFieldValue, fallback: number): number {
  if (typeof value === "number") return value;
  const raw = text(value).trim();
  if (!/^\d+$/.test(raw)) return fallback;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

function safeMessage(cause: unknown, secrets: readonly string[]): string {
  let message = cause instanceof Error ? cause.message : "Dữ liệu không hợp lệ.";
  for (const secret of secrets) {
    if (secret.length >= 4 && message.includes(secret)) {
      message = message.split(secret).join("[đã che]");
    }
  }
  return message;
}

function collectSecrets(fields: Record<string, ImportFieldValue>): string[] {
  const secrets: string[] = [];
  for (const [key, value] of Object.entries(fields)) {
    if (
      /pass|secret|token|key|code|raw|content|notes/i.test(key) &&
      typeof value === "string" &&
      value.length >= 4
    ) {
      secrets.push(value);
    }
  }
  return secrets;
}

function common(
  raw: RawImportItem,
  now: number,
  titleFallback: string,
): {
  id: string;
  title: string;
  category: string;
  project: string;
  tags: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
} {
  const fields = raw.fields;
  const title = text(fields.title) || titleFallback;
  return {
    id: newId(),
    title: title.slice(0, 200),
    category: text(fields.category),
    project: text(fields.project),
    tags: list(fields.tags).slice(0, 20),
    favorite: bool(fields.favorite),
    createdAt: now,
    updatedAt: now,
  };
}

function buildItem(
  raw: RawImportItem,
  resolveLink: (value: string, warnings: string[]) => string | undefined,
  warnings: string[],
  now: number,
): { item: VaultItem | null; reason: string } {
  const fields = raw.fields;
  const metadata = common(raw, now, text(fields.serviceName) || "Mục nhập");

  switch (raw.targetType) {
    case "totp": {
      const algorithmRaw = text(fields.algorithm).toUpperCase().replace(/-/g, "");
      const algorithm =
        algorithmRaw === "SHA256" || algorithmRaw === "SHA512"
          ? `SHA-${algorithmRaw.slice(3)}`
          : "SHA-1";
      if (algorithmRaw && !["SHA1", "SHA256", "SHA512"].includes(algorithmRaw)) {
        warnings.push("Thuật toán OTP không được hỗ trợ; dùng SHA-1.");
      }
      const digitsValue = integer(fields.digits, 6);
      const periodValue = integer(fields.period, 30);
      if (digitsValue !== 6 && digitsValue !== 8) {
        warnings.push("Số chữ số OTP không hợp lệ; dùng 6.");
      }
      if (periodValue < 1 || periodValue > 300) {
        warnings.push("Chu kỳ OTP không hợp lệ; dùng 30 giây.");
      }
      return {
        item: {
          ...metadata,
          type: "totp",
          issuer: text(fields.issuer) || metadata.title,
          account: text(fields.account),
          secret: text(fields.secret),
          algorithm: algorithm as TotpAlgorithm,
          digits: digitsValue === 8 ? 8 : 6,
          period: periodValue >= 1 && periodValue <= 300 ? periodValue : 30,
        },
        reason: "",
      };
    }
    case "password": {
      const originalUrl = text(fields.websiteUrl);
      let websiteUrl = originalUrl;
      if (originalUrl && !/^https?:\/\//i.test(originalUrl)) {
        websiteUrl = "";
        warnings.push("URL không hợp lệ; đã bỏ URL và giữ nguyên mật khẩu.");
      }
      const noteParts = [text(fields.notes)];
      if (originalUrl && !websiteUrl) {
        noteParts.push(`URL gốc (không hợp lệ): ${originalUrl}`);
      }
      const totpId = raw.links?.totpId
        ? resolveLink(raw.links.totpId, warnings)
        : undefined;
      return {
        item: {
          ...metadata,
          type: "password",
          serviceName: text(fields.serviceName) || metadata.title,
          websiteUrl,
          username: text(fields.username),
          email: text(fields.email),
          password: text(fields.password),
          notes: noteParts.filter(Boolean).join("\n"),
          ...(totpId ? { totpId } : {}),
        },
        reason: "",
      };
    }
    case "api_key": {
      const environmentRaw = text(fields.environment).toLowerCase();
      const environments = [
        "development", "testing", "staging", "production", "personal", "custom",
      ];
      const environment = environments.includes(environmentRaw)
        ? (environmentRaw as "development" | "testing" | "staging" | "production" | "personal" | "custom")
        : "custom";
      if (environmentRaw && !environments.includes(environmentRaw)) {
        warnings.push("Environment không được nhận diện; dùng custom.");
      }
      return {
        item: {
          ...metadata,
          type: "api_key",
          provider: text(fields.provider) || metadata.title,
          keyName: text(fields.keyName) || metadata.title,
          apiKey: text(fields.apiKey),
          environment,
          ...(text(fields.accessToken) ? { accessToken: text(fields.accessToken) } : {}),
          ...(text(fields.refreshToken) ? { refreshToken: text(fields.refreshToken) } : {}),
          ...(text(fields.clientId) ? { clientId: text(fields.clientId) } : {}),
          ...(text(fields.clientSecret) ? { clientSecret: text(fields.clientSecret) } : {}),
          ...(text(fields.baseUrl) ? { baseUrl: text(fields.baseUrl) } : {}),
          ...(text(fields.notes) ? { notes: text(fields.notes) } : {}),
        },
        reason: "",
      };
    }
    case "ssh": {
      const port = integer(fields.port, 22);
      if (port < 1 || port > 65535) warnings.push("Port SSH không hợp lệ; dùng 22.");
      return {
        item: {
          ...metadata,
          type: "ssh",
          serverName: text(fields.serverName) || metadata.title,
          host: text(fields.host),
          port: port >= 1 && port <= 65535 ? port : 22,
          username: text(fields.username),
          password: text(fields.password),
          privateKey: text(fields.privateKey),
          publicKey: text(fields.publicKey),
          passphrase: text(fields.passphrase),
          provider: text(fields.provider),
          region: text(fields.region),
          notes: text(fields.notes),
        },
        reason: "",
      };
    }
    case "environment": {
      const variables: EnvironmentVariable[] = Array.isArray(fields.variables)
        ? fields.variables
            .filter((entry): entry is string => typeof entry === "string" && entry.includes("="))
            .map((entry) => {
              const index = entry.indexOf("=");
              return { key: entry.slice(0, index), value: entry.slice(index + 1) };
            })
        : [];
      const environments: readonly ItemEnvironment[] = [
        "development", "testing", "staging", "production", "personal", "custom",
      ];
      const rawEnvironment = text(fields.environment).toLowerCase();
      const environment: ItemEnvironment = environments.includes(rawEnvironment as ItemEnvironment)
        ? (rawEnvironment as ItemEnvironment)
        : "custom";
      return {
        item: {
          ...metadata,
          type: "environment",
          projectName: text(fields.projectName) || metadata.project || "Mặc định",
          environment,
          filename: text(fields.filename) || ".env",
          rawContent: text(fields.rawContent),
          notes: text(fields.notes),
          ...(text(fields.serviceName) ? { serviceName: text(fields.serviceName) } : {}),
          ...(text(fields.relativePath) ? { relativePath: text(fields.relativePath) } : {}),
          ...(variables.length ? { variables } : {}),
        },
        reason: "",
      };
    }
    case "secure_note":
      return {
        item: {
          ...metadata,
          type: "secure_note",
          content: text(fields.content),
          format: /markdown|\.md/i.test(text(fields.format)) ? "markdown" : "plaintext",
          ...(bool(fields.pinned) ? { pinned: true } : {}),
        },
        reason: "",
      };
    case "recovery_codes": {
      const codes: RecoveryCode[] = list(fields.codes).map((code) => ({
        id: newId(),
        code,
        used: false,
        createdAt: now,
      }));
      const passwordId = raw.links?.passwordId
        ? resolveLink(raw.links.passwordId, warnings)
        : undefined;
      const totpId = raw.links?.totpId
        ? resolveLink(raw.links.totpId, warnings)
        : undefined;
      return {
        item: {
          ...metadata,
          type: "recovery_codes",
          service: text(fields.service) || metadata.title,
          account: text(fields.account),
          codes,
          notes: text(fields.notes),
          ...(passwordId ? { passwordId } : {}),
          ...(totpId ? { totpId } : {}),
        },
        reason: "",
      };
    }
    case "custom": {
      const customFields: CustomField[] = Array.isArray(fields.fields)
        ? fields.fields.map((entry, index) => {
            const separator = entry.indexOf(":");
            const key = separator === -1 ? entry : entry.slice(0, separator);
            const value = separator === -1 ? "" : entry.slice(separator + 1);
            return {
              id: newId(),
              key: key.trim(),
              label: key.trim(),
              type: "text" as const,
              value,
              revealed: false,
              sensitive: false,
              order: index,
            };
          })
        : [];
      return {
        item: {
          ...metadata,
          type: "custom",
          fields: customFields,
          notes: text(fields.notes),
          ...(text(fields.description) ? { description: text(fields.description) } : {}),
        },
        reason: "",
      };
    }
    case null:
      return {
        item: null,
        reason: raw.unsupportedReason || "Loại item không được hỗ trợ.",
      };
  }
}

/**
 * Converts provider rows into full VaultItem objects with freshly generated
 * IDs. Source IDs are remapped via a per-batch table so Password <-> TOTP and
 * Recovery Code links survive the import without risking ID collisions.
 */
export function normalizeImportBatch(
  rawItems: readonly RawImportItem[],
  sourceType: string,
): NormalizedBatch {
  const now = Date.now();
  const idMap = new Map<string, string>();
  for (const raw of rawItems) {
    if (raw.sourceId && raw.targetType) {
      if (!idMap.has(raw.sourceId)) idMap.set(raw.sourceId, newId());
    }
  }

  const items = rawItems.map((raw, index): NormalizedImportItem => {
    const warnings = [...(raw.warnings ?? [])];
    const unsupportedFields = [...(raw.unsupportedFields ?? [])];
    const key = `import-${index}`;

    if (!raw.targetType) {
      return {
        key,
        sourceType,
        sourceRow: raw.sourceRow,
        targetType: null,
        item: null,
        warnings,
        validationErrors: [raw.unsupportedReason || "Không xác định được loại item."],
        unsupportedFields,
        duplicateStatus: "none",
        selected: false,
      };
    }

    const resolveLink = (value: string, target: string[]): string | undefined => {
      const mapped = idMap.get(value);
      if (mapped) return mapped;
      if (value) {
        target.push("Liên kết tới item không nằm trong đợt nhập đã bị bỏ.");
      }
      return undefined;
    };

    const built = buildItem(raw, resolveLink, warnings, now);
    if (!built.item) {
      return {
        key,
        sourceType,
        sourceRow: raw.sourceRow,
        targetType: raw.targetType,
        item: null,
        warnings,
        validationErrors: [built.reason],
        unsupportedFields,
        duplicateStatus: "none",
        selected: false,
      };
    }

    // Remap a source id only when it belongs to this item's newly built id.
    const ownMapped = raw.sourceId ? idMap.get(raw.sourceId) : undefined;
    if (ownMapped) {
      const resolved = { ...built.item, id: ownMapped } as VaultItem;
      built.item = resolved;
    }

    const validationErrors: string[] = [];
    try {
      validateVaultItem(built.item);
    } catch (cause) {
      validationErrors.push(safeMessage(cause, collectSecrets(raw.fields)));
    }

    return {
      key,
      sourceType,
      sourceRow: raw.sourceRow,
      targetType: raw.targetType,
      item: built.item,
      warnings,
      validationErrors,
      unsupportedFields,
      duplicateStatus: "none",
      selected: validationErrors.length === 0,
    };
  });

  return { items, sourceType };
}
