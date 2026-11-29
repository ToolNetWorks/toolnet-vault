"use client";

import { useRef, useState } from "react";

import { readImportFile } from "../utils/import-file";
import type { ImportedFile } from "../utils/import-file";
import type { ImportSource } from "../utils/import-sources";

interface Props {
  source: ImportSource;
  file: ImportedFile | null;
  busy: boolean;
  error: string;
  onFile: (file: ImportedFile) => void;
  onPaste: (text: string) => void;
  onBack: () => void;
  onNext: () => void;
}

const ACCEPT: Record<string, string> = {
  "apple-csv": ".csv,text/csv",
  "google-csv": ".csv,text/csv",
  "chrome-csv": ".csv,text/csv",
  "edge-csv": ".csv,text/csv",
  "firefox-csv": ".csv,text/csv",
  "bitwarden-csv": ".csv,text/csv",
  "bitwarden-json": ".json,application/json",
  "onepassword-csv": ".csv,text/csv",
  "lastpass-csv": ".csv,text/csv",
  "keepass-csv": ".csv,text/csv",
  "keepass-xml": ".xml,text/xml,application/xml",
  "toolnet-backup": ".vault,.json,application/json",
  "toolnet-json": ".json,application/json",
  "generic-csv": ".csv,text/csv",
  "generic-json": ".json,application/json",
  "otpauth-uri": "text/plain",
  "google-migration-uri": "text/plain",
};

export function ImportFilePicker({
  source,
  file,
  busy,
  error,
  onFile,
  onPaste,
  onBack,
  onNext,
}: Props) {
  const [paste, setPaste] = useState("");
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const accept = [...new Set(source.formats.map((format) => ACCEPT[format] ?? "").filter(Boolean))].join(",");

  async function ingest(next: File | undefined): Promise<void> {
    if (!next || busy) return;
    setLocalError("");
    try {
      onFile(await readImportFile(next));
    } catch (cause) {
      setLocalError(cause instanceof Error ? cause.message : "Không đọc được file.");
    }
  }

  return (
    <div className="ie-step">
      <div
        className={dragging ? "ie-dropzone active" : "ie-dropzone"}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void ingest(event.dataTransfer.files[0]);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          className="import-file-input"
          accept={accept || undefined}
          onChange={(event) => {
            void ingest(event.target.files?.[0]);
            event.target.value = "";
          }}
          aria-label={`Chọn file ${source.label}`}
        />
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          Chọn file từ thiết bị
        </button>
        <p className="form-help">
          Kéo thả-file trên Desktop hoặc dùng Files trên iPhone/iPad. Tối đa 4 MiB.
        </p>
      </div>

      {source.formats.includes("otpauth-uri") ||
      source.formats.includes("google-migration-uri") ||
      source.formats.includes("generic-json") ||
      source.formats.includes("generic-csv") ? (
        <div className="ie-paste">
          <label htmlFor="ie-paste-input">Hoặc dán nội dung</label>
          <textarea
            id="ie-paste-input"
            className="secret-hidden env-monospace"
            value={paste}
            maxLength={4 * 1024 * 1024}
            onChange={(event) => setPaste(event.target.value)}
            rows={4}
          />
          <button
            type="button"
            className="secondary-button"
            disabled={busy || !paste.trim()}
            onClick={() => {
              setLocalError("");
              try {
                onPaste(paste);
                setPaste("");
              } catch (cause) {
                setLocalError(cause instanceof Error ? cause.message : "Nội dung không hợp lệ.");
              }
            }}
          >
            Dùng nội dung đã dán
          </button>
        </div>
      ) : null}

      {source.formats.includes("toolnet-backup") && (
        <p className="form-help">
          Backup mã hóa cần Master Password của chính backup để giải mã. Bạn sẽ nhập ở bước tiếp theo.
        </p>
      )}

      {file && (
        <div className="ie-file-info" role="status">
          <strong>{file.filename || "Nội dung đã dán"}</strong>
          <span>{file.bytes} byte · UTF-8 {file.hasBom ? "có BOM" : "không BOM"}</span>
        </div>
      )}

      {(localError || error) && (
        <p className="form-error" role="alert">{localError || error}</p>
      )}

      <div className="wizard-actions">
        <button type="button" className="secondary-button" onClick={onBack}>Quay lại</button>
        <button type="button" className="primary-button" disabled={!file || busy} onClick={onNext}>
          Phân tích
        </button>
      </div>
    </div>
  );
}
