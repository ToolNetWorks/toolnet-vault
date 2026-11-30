"use client";

import { useMemo, useState } from "react";

import { downloadBackup } from "@/core/backup/download";
import type { useVault } from "@/core/vault/use-vault";
import { buildSafeTemplate } from "@/modules/environment/utils/env-template";
import { parseEnv, serializeEnv } from "@/modules/environment/utils/env-parser";
import { recoveryExportText } from "@/modules/recovery-codes/utils/recovery-export";
import { buildSshConfig } from "@/modules/ssh/utils/ssh-config";
import { connectionJson } from "@/modules/api-keys/utils/api-key-copy";

import { ExportSelection } from "./export-selection";
import { ExportConfirmation } from "./export-confirmation";
import { buildPasswordCsv } from "../utils/export-csv";
import { buildToolNetExport, serializeToolNetExport } from "../utils/export-json";
import { exportFilename } from "../utils/export-filename";
import { downloadText } from "../utils/export-download";
import { selectExportItems } from "../utils/export-selection";
import type { ExportScope } from "../utils/export-selection";
import { verifyMasterPassword } from "../utils/reauth";

type ExportFormat =
  | "encrypted-full"
  | "encrypted-type"
  | "encrypted-project"
  | "encrypted-selected"
  | "password-csv"
  | "password-json"
  | "env-files"
  | "secure-notes"
  | "recovery-codes"
  | "ssh-config"
  | "api-connection"
  | "toolnet-json";

interface FormatOption {
  id: ExportFormat;
  label: string;
  detail: string;
  plaintext: boolean;
}

const ENCRYPTED: FormatOption[] = [
  { id: "encrypted-full", label: "Backup mã hóa toàn bộ Vault", detail: "Khuyến nghị", plaintext: false },
  { id: "encrypted-type", label: "Backup mã hóa theo loại", detail: "Mã hóa bằng khóa phiên hiện tại", plaintext: false },
  { id: "encrypted-project", label: "Backup mã hóa theo project", detail: "Mã hóa bằng khóa phiên hiện tại", plaintext: false },
  { id: "encrypted-selected", label: "Backup mã hóa item được chọn", detail: "Không kèm liên kết ngoài phạm vi", plaintext: false },
];

const PLAINTEXT: FormatOption[] = [
  { id: "password-csv", label: "Password CSV", detail: "Cảnh báo công thức bảng tính", plaintext: true },
  { id: "password-json", label: "Password JSON", detail: "Schema ToolNet đã công bố", plaintext: true },
  { id: "env-files", label: "Environment Files", detail: ".env và .env.example", plaintext: true },
  { id: "secure-notes", label: "Secure Notes", detail: ".txt hoặc .md", plaintext: true },
  { id: "recovery-codes", label: "Recovery Codes", detail: ".txt", plaintext: true },
  { id: "ssh-config", label: "SSH Config", detail: "Không chứa private key", plaintext: true },
  { id: "api-connection", label: "API Key connection", detail: "Không chứa secret", plaintext: true },
  { id: "toolnet-json", label: "Định dạng ToolNet Vault", detail: "Chứa mọi secret đã chọn", plaintext: true },
];

const ALL_FORMATS = [...ENCRYPTED, ...PLAINTEXT];

interface Props {
  vault: ReturnType<typeof useVault>;
}

export function ExportWorkspace({ vault }: Props) {
  const [format, setFormat] = useState<ExportFormat | null>(null);
  const [scope, setScope] = useState<ExportScope>({ kind: "all" });
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [spreadsheetSafe, setSpreadsheetSafe] = useState(false);

  const option = ALL_FORMATS.find((entry) => entry.id === format) ?? null;
  const items = useMemo(() => selectExportItems(vault.data, scope), [vault.data, scope]);

  function reset(): void {
    setFormat(null);
    setScope({ kind: "all" });
    setSelectedIds(new Set());
    setConfirming(false);
    setPassword("");
    setError("");
    setDone("");
    setSpreadsheetSafe(false);
  }

  async function execute(): Promise<void> {
    if (!option || !vault.canUse() || busy) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      if (option.plaintext) {
        const verified = await verifyMasterPassword(vault.exportBackup, password, vault.canUse);
        if (!verified || !vault.canUse()) {
          throw new Error("Xác thực lại thất bại hoặc phiên Vault đã kết thúc. Không tạo file.");
        }
      }

      const now = Date.now();
      switch (format) {
        case "encrypted-full": {
          const backup = await vault.exportBackup();
          if (!backup || !vault.canUse()) throw new Error("Không xuất được backup mã hóa.");
          downloadBackup(backup);
          break;
        }
        case "encrypted-type":
        case "encrypted-project":
        case "encrypted-selected": {
          const ids = items.map((item) => item.id);
          const backup = await vault.exportBackupSubset(ids);
          if (!backup || !vault.canUse()) throw new Error("Không xuất được backup mã hóa.");
          downloadBackup(backup);
          break;
        }
        case "password-csv": {
          const passwords = items.filter((item) => item.type === "password");
          const result = buildPasswordCsv(passwords, { spreadsheetSafe });
          downloadText(result.csv, exportFilename("passwords", "csv", now));
          setDone(result.warning || `Đã xuất ${passwords.length} password.`);
          break;
        }
        case "password-json": {
          const passwords = items.filter((item) => item.type === "password");
          const document = buildToolNetExport(passwords, now);
          downloadText(serializeToolNetExport(document), exportFilename("passwords", "json", now), "application/json");
          break;
        }
        case "env-files": {
          const environments = items.filter((item) => item.type === "environment");
          const sections = environments.map((item) => {
            const parsed = parseEnv(item.rawContent);
            return `# ${item.filename}\n${serializeEnv(parsed)}\n`;
          });
          downloadText(sections.join("\n"), exportFilename("environment", "txt", now));
          const templates = environments.map((item) => {
            const parsed = parseEnv(item.rawContent);
            return `# ${item.filename} (safe template)\n${buildSafeTemplate(parsed)}\n`;
          });
          downloadText(templates.join("\n"), exportFilename("environment-example", "txt", now));
          break;
        }
        case "secure-notes": {
          const notes = items.filter((item) => item.type === "secure_note");
          downloadText(
            notes.map((item) => `# ${item.title}\n\n${item.content}\n`).join("\n---\n\n"),
            exportFilename("secure-notes", "md", now),
            "text/markdown;charset=utf-8",
          );
          break;
        }
        case "recovery-codes": {
          const sets = items.filter((item) => item.type === "recovery_codes");
          downloadText(
            sets.map((item) => `# ${item.title}\n${recoveryExportText(item.codes)}\n`).join("\n"),
            exportFilename("recovery-codes", "txt", now),
          );
          break;
        }
        case "ssh-config": {
          const servers = items.filter((item) => item.type === "ssh");
          const blocks = servers.map((item) =>
            buildSshConfig({
              alias: item.serverName.replace(/[^A-Za-z0-9_.-]/g, "-").slice(0, 64) || item.id,
              host: item.host,
              port: item.port,
              username: item.username,
              ...(item.keyLabel ? { keyLabel: item.keyLabel } : {}),
            }),
          );
          downloadText(blocks.join("\n\n"), exportFilename("ssh-config", "config", now));
          break;
        }
        case "api-connection": {
          const keys = items.filter((item) => item.type === "api_key");
          downloadText(
            JSON.stringify(keys.map((item) => JSON.parse(connectionJson(item))), null, 2),
            exportFilename("api-connections", "json", now),
            "application/json",
          );
          break;
        }
        case "toolnet-json": {
          const document = buildToolNetExport(items, now);
          downloadText(serializeToolNetExport(document), exportFilename("toolnet-export", "json", now), "application/json");
          break;
        }
      }

      if (!vault.canUse()) {
        throw new Error("Phiên Vault kết thúc trong lúc xuất. Kiểm tra file được tạo.");
      }
      if (!done) setDone(`Đã xuất ${items.length} item.`);
      setConfirming(false);
      setPassword("");
    } catch (cause) {
      // Clear reauthentication input on every failure path, not only success.
      setPassword("");
      setError(cause instanceof Error ? cause.message : "Xuất thất bại.");
    } finally {
      setBusy(false);
    }
  }

  if (!format) {
    return (
      <div className="ie-step">
        <p className="form-help">
          Encrypted Backup là phương thức được khuyến nghị. Toàn bộ xử lý diễn ra trong
          phiên Vault đã mở khóa; không gửi dữ liệu tới máy chủ hay dịch vụ bên ngoài.
        </p>
        <h3>Backup mã hóa</h3>
        <div className="ie-source-grid">
          {ENCRYPTED.map((entry) => (
            <button key={entry.id} type="button" className="ie-source" onClick={() => { setFormat(entry.id); setError(""); setDone(""); }}>
              <strong>{entry.label}</strong><span>{entry.detail}</span>
            </button>
          ))}
        </div>
        <h3>Xuất khác</h3>
        <div className="ie-source-grid">
          {PLAINTEXT.map((entry) => (
            <button key={entry.id} type="button" className="ie-source" onClick={() => { setFormat(entry.id); setError(""); setDone(""); }}>
              <strong>{entry.label}</strong><span>{entry.detail}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!confirming) {
    return (
      <div className="ie-step">
        <p className="form-help">{option?.label}</p>
        <ExportSelection
          data={vault.data}
          scope={scope}
          onScope={(next) => {
            setScope(next);
            if (next.kind === "items") setSelectedIds(new Set(next.ids));
          }}
          selectedIds={selectedIds}
          onToggle={(id) => {
            setSelectedIds((previous) => {
              const next = new Set(previous);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              if (scope.kind === "items") setScope({ kind: "items", ids: [...next] });
              return next;
            });
          }}
        />
        <div className="wizard-actions">
          <button type="button" className="secondary-button" onClick={reset}>Quay lại</button>
          <button type="button" className="primary-button" disabled={items.length === 0} onClick={() => setConfirming(true)}>Tiếp tục</button>
        </div>
      </div>
    );
  }

  return (
    <div className="ie-step">
      <ExportConfirmation
        title={option?.label ?? "Xuất dữ liệu"}
        detail={option?.detail ?? ""}
        count={items.length}
        plaintext={option?.plaintext ?? false}
        password={password}
        onPassword={setPassword}
        onConfirm={() => void execute()}
        onCancel={() => setConfirming(false)}
        busy={busy}
        error={error}
        showSpreadsheetSafe={format === "password-csv"}
        spreadsheetSafe={spreadsheetSafe}
        onSpreadsheetSafe={setSpreadsheetSafe}
      />
      {done && <p className="form-help" role="status">{done}</p>}
    </div>
  );
}
