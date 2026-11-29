import { parseCsv } from "./csv-parser";

export type ImportFormat =
  | "toolnet-backup"
  | "toolnet-json"
  | "bitwarden-json"
  | "generic-json"
  | "apple-csv"
  | "google-csv"
  | "chrome-csv"
  | "edge-csv"
  | "firefox-csv"
  | "bitwarden-csv"
  | "onepassword-csv"
  | "lastpass-csv"
  | "keepass-csv"
  | "generic-csv"
  | "keepass-xml"
  | "otpauth-uri"
  | "google-migration-uri";

export interface FormatCandidate {
  format: ImportFormat;
  confidence: "high" | "medium" | "low";
  reason: string;
}

export interface DetectionInput {
  text: string;
  filename?: string;
}

const HEADER_SIGNATURES: Array<{
  format: ImportFormat;
  required: string[];
  bonus?: string[];
}> = [
  {
    format: "bitwarden-csv",
    required: ["folder", "type", "name", "uri", "username", "password"],
    bonus: ["favorite", "totp", "notes"],
  },
  {
    format: "lastpass-csv",
    required: ["url", "username", "password"],
    bonus: ["grouping", "favorite", "extra"],
  },
  {
    format: "onepassword-csv",
    required: ["title", "username", "password"],
    bonus: ["website", "notes", "tags"],
  },
  {
    format: "apple-csv",
    required: ["title", "url", "username", "password"],
    bonus: ["notes", "otpauth"],
  },
  {
    format: "google-csv",
    required: ["name", "url", "username", "password"],
    bonus: ["note"],
  },
  {
    format: "edge-csv",
    required: ["website", "username", "password"],
    bonus: ["title", "notes"],
  },
  {
    format: "firefox-csv",
    required: ["url", "username", "password"],
    bonus: ["title", "notes", "httpRealm", "formActionOrigin"],
  },
  {
    format: "keepass-csv",
    required: ["title", "username", "password"],
    bonus: ["url", "notes", "group", "tags"],
  },
];

function extensionHint(filename: string | undefined): string {
  const name = (filename ?? "").split(/[\\/]/).pop()?.toLowerCase() ?? "";
  if (name.endsWith(".vault")) return "toolnet-backup";
  if (name.endsWith(".xml")) return "keepass-xml";
  if (name.endsWith(".csv")) return "generic-csv";
  if (name.endsWith(".json")) return "generic-json";
  return "";
}

/**
 * Content-first detection. File names and MIME types are hints only; when
 * several formats share a structure every plausible candidate is returned and
 * the caller must let the user choose — nothing is auto-committed here.
 */
export function detectFormats(input: DetectionInput): FormatCandidate[] {
  const text = input.text.replace(/^\uFEFF/, "").trim();
  if (!text) return [];
  const candidates: FormatCandidate[] = [];
  const push = (
    format: ImportFormat,
    confidence: FormatCandidate["confidence"],
    reason: string,
  ): void => {
    if (!candidates.some((entry) => entry.format === format)) {
      candidates.push({ format, confidence, reason });
    }
  };

  if (text.startsWith("otpauth-migration://")) {
    push("google-migration-uri", "high", "URI di chuyển Google Authenticator");
    return candidates;
  }
  if (text.startsWith("otpauth://")) {
    push("otpauth-uri", "high", "URI otpauth");
    return candidates;
  }

  if (text.startsWith("{") || text.startsWith("[")) {
    let value: unknown = null;
    try {
      value = JSON.parse(text);
    } catch {
      push("generic-json", "low", "JSON không phân tích được");
      return candidates;
    }
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      if (record.format === "toolnet-vault-backup") {
        push("toolnet-backup", "high", "Envelope backup ToolNet Vault");
        return candidates;
      }
      if (
        typeof record.format === "string" &&
        record.format.startsWith("toolnet-vault-export")
      ) {
        push("toolnet-json", "high", "Định dạng xuất ToolNet Vault");
      } else if (
        Array.isArray(record.items) &&
        typeof record.version === "number"
      ) {
        push("toolnet-json", "medium", "Cấu trúc items/version giống ToolNet");
      }
      if (
        Array.isArray(record.items) &&
        record.items.some(
          (entry) =>
            typeof entry === "object" &&
            entry !== null &&
            "login" in (entry as Record<string, unknown>),
        )
      ) {
        push("bitwarden-json", "high", "Item Bitwarden có trường login");
      }
      if (candidates.length === 0) {
        push("generic-json", "medium", "Đối tượng JSON");
      }
    } else {
      push("generic-json", "medium", "Mảng JSON");
    }
    const hint = extensionHint(input.filename);
    if (hint === "toolnet-backup") {
      push("toolnet-backup", "low", "Gợi ý từ phần mở rộng .vault");
    }
    return candidates;
  }

  if (text.startsWith("<")) {
    if (/<KeePassFile[\s>]/i.test(text)) {
      push("keepass-xml", "high", "Phần tử gốc KeePassFile");
    }
    return candidates;
  }

  try {
    const parsed = parseCsv(text, { maxRows: 4 });
    const headers = parsed.header.map((name) => name.trim().toLowerCase());
    for (const signature of HEADER_SIGNATURES) {
      if (signature.required.every((name) => headers.includes(name))) {
        const bonus = signature.bonus ?? [];
        const matched = headers.filter((name) => bonus.includes(name)).length;
        push(
          signature.format,
          matched > 0 ? "high" : "medium",
          `CSV có các cột ${signature.required.join(", ")}`,
        );
      }
    }
    if (candidates.length === 0) {
      push("generic-csv", "medium", "CSV không khớp định dạng đã biết");
    }
    if (extensionHint(input.filename) === "generic-csv") {
      push("generic-csv", "low", "Gợi ý từ phần mở rộng .csv");
    }
  } catch {
    push("generic-csv", "low", "Không nhận diện được cấu trúc");
  }

  return candidates;
}
