"use client";

import {
  useState,
  type ChangeEvent,
} from "react";

import {
  Upload,
} from "lucide-react";
import { useItemLinks } from "@/components/vault/link-context";

import {
  inspectPastedEnv,
  readEnvFile,
  type EnvImportResult,
} from "../utils/env-import";

interface Props {
  busy: boolean;
  canUse: () => boolean;
  onApply: (raw: string) => void;
}

export function EnvironmentImport({
  busy,
  canUse,
  onApply,
}: Props) {
  const [paste, setPaste] = useState("");
  const context = useItemLinks();
  const [result, setResult] = useState<
    EnvImportResult | null
  >(null);

  function apply(): void {
    if (
      busy ||
      !canUse() ||
      !result?.ok
    ) {
      return;
    }
    onApply(result.raw);
    setResult(null);
    setPaste("");
  }

  async function importFile(
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy || !canUse()) return;

    const generation = context?.vault.getSessionGeneration();
    const outcome = await readEnvFile(file);
    if (!canUse() || context && context.vault.getSessionGeneration() !== generation) {
      setResult(null);
      return;
    }
    setResult(outcome);
  }

  function analyzePaste(): void {
    if (busy || !canUse()) return;
    setResult(inspectPastedEnv(paste));
  }

  return (
    <section className="env-import">
      <h3>Import ENV</h3>

      <div className="env-import-controls">
        <label
          className="secondary-button"
          htmlFor="env-import-file"
        >
          <Upload size={15} />
          Nhập từ file
        </label>
        <input
          id="env-import-file"
          type="file"
          className="env-file-input"
          accept=".env,.txt,.example,text/plain"
          disabled={busy}
          onChange={(event) => {
            void importFile(event);
          }}
        />
      </div>

      <label htmlFor="env-import-paste">
        Hoặc dán nội dung ENV
      </label>
      <textarea
        id="env-import-paste"
        rows={4}
        value={paste}
        disabled={busy}
        autoComplete="off"
        spellCheck={false}
        className="secret-hidden env-monospace"
        onChange={(event) =>
          setPaste(event.target.value)
        }
      />

      <button
        type="button"
        className="secondary-button"
        disabled={busy || !paste}
        onClick={analyzePaste}
      >
        Phân tích nội dung
      </button>

      {result && !result.ok && (
        <p className="form-error" role="alert">
          {result.reason}
        </p>
      )}

      {result?.ok && (
        <div className="env-import-summary">
          <p className="form-help">
            {result.variableCount} biến · {result.bytes} bytes
            {result.hasBom ? " · có BOM" : ""}
          </p>
          <p className="form-help">
            {result.validation.errors} lỗi ·{" "}
            {result.validation.warnings} cảnh báo
          </p>
          {result.validation.duplicates.length > 0 && (
            <p className="form-help">
              Trùng tên: {result.validation.duplicates.join(", ")}
            </p>
          )}
          <button
            type="button"
            className="primary-button"
            disabled={busy}
            onClick={apply}
          >
            Dùng nội dung này
          </button>
        </div>
      )}

      <p className="form-help">
        File được đọc hoàn toàn trên thiết bị. Nội dung chỉ
        được mã hóa khi bạn bấm Lưu; không upload plaintext.
      </p>
    </section>
  );
}
