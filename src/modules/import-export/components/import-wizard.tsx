"use client";

import { useCallback, useMemo, useState } from "react";

import type { useVault } from "@/core/vault/use-vault";

import { analyzeImport } from "../utils/import-pipeline";
import type { ImportAnalysis } from "../utils/import-pipeline";
import { parseCsv } from "../parsers/csv-parser";
import { detectFormats } from "../parsers/detect-format";
import type { FormatCandidate, ImportFormat } from "../parsers/detect-format";
import { pasteImport } from "../utils/import-file";
import type { ImportedFile } from "../utils/import-file";
import { importSourceById } from "../utils/import-sources";
import type { CustomColumnMapping } from "../adapters";
import { applyConflictDecisions } from "../utils/import-conflicts";
import type { ConflictDecision } from "../utils/import-conflicts";
import { commitImportItems } from "../utils/import-commit";
import type { ImportCommitReport } from "../utils/import-commit";
import { checkImportCapacity } from "../utils/import-limits";
import { assertV2Writable } from "../utils/import-validation";

import { ImportSourcePicker } from "./import-source-picker";
import { ImportFilePicker } from "./import-file-picker";
import { ImportPreview } from "./import-preview";
import { ImportMapping } from "./import-mapping";
import { ImportConflicts } from "./import-conflicts";
import { ImportSummary } from "./import-summary";

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

interface Props {
  vault: ReturnType<typeof useVault>;
  onClose: () => void;
}

const STEP_LABELS: Record<Step, string> = {
  1: "Nguồn",
  2: "File",
  3: "Định dạng",
  4: "Xem trước",
  5: "Chọn",
  6: "Xung đột",
  7: "Xác nhận",
  8: "Kết quả",
};

export function ImportWizard({ vault, onClose }: Props) {
  const [step, setStep] = useState<Step>(1);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [file, setFile] = useState<ImportedFile | null>(null);
  const [candidates, setCandidates] = useState<FormatCandidate[]>([]);
  const [format, setFormat] = useState<ImportFormat | null>(null);
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [decisions, setDecisions] = useState<Record<string, ConflictDecision>>({});
  const [backupPassword, setBackupPassword] = useState("");
  const [folderAs, setFolderAs] = useState<"category" | "project">("category");
  const [includeCardIdentity, setIncludeCardIdentity] = useState(false);
  const [mapping, setMapping] = useState<CustomColumnMapping>({
    targetType: "password",
    columns: {},
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<ImportCommitReport | null>(null);
  const [finalCounts, setFinalCounts] = useState({ duplicate: 0, conflict: 0, skipped: 0 });

  const source = sourceId ? importSourceById(sourceId) : undefined;
  const currentItems = useMemo(() => vault.data?.items ?? [], [vault.data]);

  const reset = useCallback(() => {
    setStep(1);
    setSourceId(null);
    setFile(null);
    setCandidates([]);
    setFormat(null);
    setAnalysis(null);
    setSelected(new Set());
    setDecisions({});
    setBackupPassword("");
    setMapping({ targetType: "password", columns: {} });
    setError("");
    setReport(null);
    setFinalCounts({ duplicate: 0, conflict: 0, skipped: 0 });
  }, []);

  const outcome = useMemo(() => {
    if (!analysis) return null;
    return applyConflictDecisions(analysis.batch, decisions, currentItems);
  }, [analysis, decisions, currentItems]);

  const selectedCount = selected.size;
  const toAdd = outcome?.items.length ?? 0;
  const toSkip = Math.max(0, selectedCount - toAdd);
  const toReplace = outcome?.replacedIds.length ?? 0;
  const conflictCount = analysis?.summary.conflict ?? 0;

  let blockedReason = "";
  // Read-only mode check during render: canUse() can lock and call setState,
  // so it must never be invoked from the render path.
  if (vault.mode !== "open") {
    blockedReason = "Vault đã khóa. Mở khóa lại trước khi nhập.";
  } else if (vault.data?.version === 3) {
    blockedReason = "Import này chưa hỗ trợ Vault có Projects. Dùng khôi phục backup mã hóa để giữ liên kết.";
  } else if (outcome && toAdd > 0) {
    try {
      assertV2Writable(outcome.items, vault.schemaVersion, vault.v2WriteEnabled);
      const capacity = checkImportCapacity(currentItems, outcome.items);
      if (!capacity.ok) blockedReason = capacity.reason;
    } catch (cause) {
      blockedReason = cause instanceof Error ? cause.message : "Import bị chặn.";
    }
  }

  function chooseSource(id: string): void {
    setSourceId(id);
    setFile(null);
    setCandidates([]);
    setFormat(null);
    setAnalysis(null);
    setError("");
  }

  function detect(): void {
    if (!file) return;
    setError("");
    const detected = detectFormats({ text: file.text, filename: file.filename });
    const allowed = source?.formats ?? [];
    const compatible = detected.filter((entry) => allowed.includes(entry.format));
    if (compatible.length === 0) {
      setError("Không nhận diện được định dạng tương thích với nguồn đã chọn. Hãy chọn lại nguồn hoặc file.");
      setCandidates(detected);
      setStep(3);
      return;
    }
    setCandidates(compatible);
    setFormat(compatible.length === 1 ? compatible[0].format : null);
    setStep(3);
  }

  async function analyze(chosen: ImportFormat | null): Promise<void> {
    if (!file || !chosen || !source) return;
    if (!vault.canUse()) {
      setError("Vault đã khóa.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await analyzeImport(
        {
          format: chosen,
          sourceType: source.id,
          filename: file.filename,
          text: file.text,
          options: {
            backupPassword,
            folderAs,
            includeCardIdentity,
            customMapping: mapping,
          },
        },
        currentItems,
      );
      if (!vault.canUse()) throw new Error("Phiên Vault đã kết thúc.");
      setAnalysis(result);
      setSelected(
        new Set(
          result.batch.items
            .filter((entry) => entry.selected)
            .map((entry) => entry.key),
        ),
      );
      setDecisions({});
      setStep(4);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không phân tích được file.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport(): Promise<void> {
    if (!outcome || blockedReason || !vault.canUse()) return;
    setBusy(true);
    setError("");
    setStep(7);
    try {
      const result = await commitImportItems({
        current: vault.data ?? { version: 2, items: [] },
        items: outcome.items,
        replacedIds: outcome.replacedIds,
        schemaVersion: vault.schemaVersion,
        v2WriteEnabled: vault.v2WriteEnabled,
        canUse: vault.canUse,
        commit: vault.commit,
      });
      setReport(result);
      setFinalCounts({
        duplicate: analysis?.summary.duplicate ?? 0,
        conflict: analysis?.summary.conflict ?? 0,
        skipped: toSkip,
      });
      // Clear transient plaintext as soon as the operation is over.
      setFile(null);
      setBackupPassword("");
      setAnalysis(null);
      setSelected(new Set());
    } catch (cause) {
      setReport({
        ok: false,
        imported: 0,
        replaced: 0,
        failed: toAdd,
        reason: cause instanceof Error ? cause.message : "Lỗi không xác định.",
      });
    } finally {
      setBusy(false);
      setStep(8);
    }
  }

  function toggle(key: string): void {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="ie-wizard">
      <div className="ie-stepper" aria-label="Các bước nhập">
        {([1, 2, 3, 4, 5, 6, 7, 8] as Step[]).map((value) => (
          <span key={value} className={value === step ? "ie-step-dot active" : "ie-step-dot"}>
            {STEP_LABELS[value]}
          </span>
        ))}
      </div>

      {step !== 8 && (
        <div className="wizard-actions ie-top-actions">
          <button type="button" className="text-button" onClick={() => { reset(); onClose(); }} disabled={busy}>
            Đóng
          </button>
        </div>
      )}

      {step === 1 && (
        <ImportSourcePicker
          value={sourceId}
          onSelect={chooseSource}
          onNext={() => setStep(2)}
        />
      )}

      {step === 2 && source && (
        <ImportFilePicker
          source={source}
          file={file}
          busy={busy}
          error={error}
          onFile={(next) => {
            setFile(next);
            setFormat(null);
            setAnalysis(null);
            setError("");
          }}
          onPaste={(text) => {
            setFile(pasteImport(text));
            setFormat(null);
            setAnalysis(null);
            setError("");
          }}
          onBack={() => setStep(1)}
          onNext={detect}
        />
      )}

      {step === 3 && (
        <div className="ie-step">
          <p className="form-help">
            Nhận diện dựa trên nội dung file, không chỉ tên file. Nếu có nhiều định dạng phù hợp,
            hãy chọn lại; không có dữ liệu nào được ghi ở bước này.
          </p>
          <div className="ie-candidates" role="radiogroup" aria-label="Định dạng file">
            {candidates.map((candidate) => (
              <button
                key={candidate.format}
                type="button"
                className={format === candidate.format ? "ie-candidate active" : "ie-candidate"}
                aria-pressed={format === candidate.format}
                onClick={() => setFormat(candidate.format)}
              >
                <strong>{candidate.format}</strong>
                <span>{candidate.reason} · {candidate.confidence}</span>
              </button>
            ))}
          </div>

          {format === "toolnet-backup" && (
            <div className="ie-mapping-row">
              <label htmlFor="ie-backup-password">Master Password của backup</label>
              <input
                id="ie-backup-password"
                type="password"
                autoComplete="off"
                className="secret-hidden"
                value={backupPassword}
                onChange={(event) => setBackupPassword(event.target.value)}
              />
            </div>
          )}
          {format === "bitwarden-json" && (
            <>
              <div className="ie-mapping-row">
                <label htmlFor="ie-folder-as">Folder Bitwarden thành</label>
                <select id="ie-folder-as" className="filter-select" value={folderAs} onChange={(event) => setFolderAs(event.target.value as "category" | "project")}>
                  <option value="category">Category</option>
                  <option value="project">Project</option>
                </select>
              </div>
              <label className="ie-check">
                <input type="checkbox" checked={includeCardIdentity} onChange={(event) => setIncludeCardIdentity(event.target.checked)} />
                Nhập Card/Identity thành Custom Item
              </label>
            </>
          )}
          {format === "generic-csv" && file && (
            <ImportMapping
              headers={(() => {
                try {
                  return parseCsv(file.text).header;
                } catch {
                  return [];
                }
              })()}
              mapping={mapping}
              onChange={setMapping}
              onApply={() => setError("")}
              onBack={() => setStep(2)}
              busy={busy}
            />
          )}

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="wizard-actions">
            <button type="button" className="secondary-button" onClick={() => setStep(2)} disabled={busy}>Quay lại</button>
            <button type="button" className="primary-button" disabled={!format || busy} onClick={() => void analyze(format)}>
              {busy ? "Đang phân tích..." : "Phân tích"}
            </button>
          </div>
        </div>
      )}

      {step === 4 && analysis && (
        <ImportPreview
          analysis={analysis}
          stage="preview"
          selected={selected}
          decisions={decisions}
          onToggle={toggle}
          onDecision={(key, decision) => setDecisions((previous) => ({ ...previous, [key]: decision }))}
          onBack={() => setStep(3)}
          onNext={() => setStep(5)}
          busy={busy}
          blockedReason={blockedReason}
        />
      )}

      {step === 5 && analysis && (
        <ImportPreview
          analysis={analysis}
          stage="select"
          selected={selected}
          decisions={decisions}
          onToggle={toggle}
          onDecision={(key, decision) => setDecisions((previous) => ({ ...previous, [key]: decision }))}
          onBack={() => setStep(4)}
          onNext={() => setStep(conflictCount > 0 ? 6 : 7)}
          busy={busy}
          blockedReason={blockedReason}
        />
      )}

      {step === 6 && analysis && (
        <ImportConflicts
          conflicts={analysis.batch.items.filter((entry) => entry.duplicateStatus === "conflict")}
          decisions={decisions}
          onDecision={(key, decision) => setDecisions((previous) => ({ ...previous, [key]: decision }))}
          onBack={() => setStep(5)}
          onNext={() => setStep(7)}
        />
      )}

      {step === 7 && (
        <ImportSummary
          toAdd={toAdd}
          toSkip={toSkip}
          toReplace={toReplace}
          conflicts={conflictCount}
          busy={busy}
          blockedReason={blockedReason}
          onBack={() => setStep(conflictCount > 0 ? 6 : 5)}
          onConfirm={() => void confirmImport()}
          onCancel={() => { reset(); onClose(); }}
        />
      )}

      {step === 8 && report && (
        <div className="ie-step">
          <h3>{report.ok ? "Nhập hoàn tất" : "Nhập không thành công"}</h3>
          <div className="ie-summary-grid" role="status">
            <div><strong>{report.imported}</strong><span>Đã nhập</span></div>
            <div><strong>{finalCounts.skipped}</strong><span>Đã bỏ qua</span></div>
            <div><strong>{finalCounts.duplicate}</strong><span>Trùng</span></div>
            <div><strong>{finalCounts.conflict}</strong><span>Xung đột</span></div>
            <div><strong>{report.failed}</strong><span>Thất bại</span></div>
          </div>
          {!report.ok && <p className="form-error" role="alert">{report.reason}</p>}
          <div className="wizard-actions">
            <button type="button" className="primary-button" onClick={() => { reset(); onClose(); }}>Đóng</button>
          </div>
        </div>
      )}
    </div>
  );
}
