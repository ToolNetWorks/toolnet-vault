import type { ImportFormat } from "../parsers/detect-format";

export interface ImportSource {
  id: string;
  label: string;
  detail: string;
  formats: ImportFormat[];
  supported: boolean;
  note?: string;
}

export const IMPORT_SOURCES: readonly ImportSource[] = [
  { id: "apple", label: "Apple Passwords", detail: "CSV", formats: ["apple-csv"], supported: true },
  { id: "google", label: "Google Password Manager", detail: "CSV", formats: ["google-csv"], supported: true },
  { id: "chrome", label: "Google Chrome", detail: "CSV", formats: ["chrome-csv"], supported: true },
  { id: "edge", label: "Microsoft Edge", detail: "CSV", formats: ["edge-csv"], supported: true },
  { id: "firefox", label: "Mozilla Firefox", detail: "CSV", formats: ["firefox-csv"], supported: true },
  { id: "bitwarden", label: "Bitwarden", detail: "JSON không mã hóa hoặc CSV", formats: ["bitwarden-json", "bitwarden-csv"], supported: true },
  { id: "onepassword", label: "1Password", detail: "CSV", formats: ["onepassword-csv"], supported: true },
  { id: "lastpass", label: "LastPass", detail: "CSV", formats: ["lastpass-csv"], supported: true },
  { id: "keepass", label: "KeePass", detail: "XML hoặc CSV (không phải KDBX)", formats: ["keepass-xml", "keepass-csv"], supported: true },
  { id: "authenticator", label: "Google Authenticator", detail: "otpauth URI, migration URI, Base32", formats: ["otpauth-uri", "google-migration-uri"], supported: true },
  { id: "toolnet", label: "ToolNet Vault Backup", detail: "Backup mã hóa V1/V2 hoặc ToolNet JSON", formats: ["toolnet-backup", "toolnet-json"], supported: true },
  { id: "custom-csv", label: "Custom CSV", detail: "Tự ánh xạ cột", formats: ["generic-csv"], supported: true },
  { id: "custom-json", label: "Custom JSON", detail: "8 loại item theo schema ToolNet", formats: ["generic-json"], supported: true },
  {
    id: "onepassword-1pux",
    label: "1Password 1PUX",
    detail: "Chưa hỗ trợ",
    formats: [],
    supported: false,
    note: "Giải nén và giải mã archive chưa được kiểm chứng. Hãy export CSV từ 1Password.",
  },
  {
    id: "keepass-kdbx",
    label: "KeePass KDBX",
    detail: "Chưa hỗ trợ",
    formats: [],
    supported: false,
    note: "Không tự giải mã KDBX. Hãy export XML hoặc CSV từ KeePass.",
  },
  {
    id: "third-party-encrypted",
    label: "Backup mã hóa bên thứ ba",
    detail: "Chưa hỗ trợ",
    formats: [],
    supported: false,
    note: "Chỉ hỗ trợ backup mã hóa của ToolNet Vault.",
  },
  {
    id: "browser-direct",
    label: "Truy cập trực tiếp browser / Keychain",
    detail: "Không thực hiện",
    formats: [],
    supported: false,
    note: "Ứng dụng chỉ đọc file người dùng cung cấp, không truy cập profile, cookie hay iCloud Keychain.",
  },
];

export function importSourceById(id: string): ImportSource | undefined {
  return IMPORT_SOURCES.find((source) => source.id === id);
}
