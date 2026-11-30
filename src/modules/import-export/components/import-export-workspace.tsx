"use client";

import { useState } from "react";

import type { useVault } from "@/core/vault/use-vault";

import { ImportWizard } from "./import-wizard";
import { ExportWorkspace } from "./export-workspace";

interface Props {
  vault: ReturnType<typeof useVault>;
  initialMode?: "import" | "export";
}

export function ImportExportWorkspace({ vault, initialMode = "import" }: Props) {
  const [mode, setMode] = useState<"import" | "export">(initialMode);
  const [wizardOpen, setWizardOpen] = useState(false);

  return (
    <div className="ie-workspace">
      <p className="form-help">
        Nhập và xuất có kiểm soát. Mọi thao tác mã hóa dùng lại phiên Vault hiện tại;
        không tạo database, endpoint hay dịch vụ mới.
      </p>

      <div className="ie-tabs" role="tablist" aria-label="Nhập và xuất dữ liệu">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "import"}
          className={mode === "import" ? "ie-tab active" : "ie-tab"}
          onClick={() => setMode("import")}
        >
          Nhập dữ liệu
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "export"}
          className={mode === "export" ? "ie-tab active" : "ie-tab"}
          onClick={() => setMode("export")}
        >
          Xuất dữ liệu
        </button>
      </div>

      {mode === "import" && (
        <div className="settings-row">
          <div>
            <strong>Nhập từ file hoặc URI</strong>
            <p className="form-help">
              Trình hướng dẫn 8 bước: chọn nguồn, file, phân tích, xem trước, chọn,
              xử lý xung đột, xác nhận và báo cáo. Không tự động ghi khi chọn file.
            </p>
          </div>
          <button type="button" className="secondary-button" onClick={() => setWizardOpen(true)} disabled={vault.mode !== "open" || vault.busy}>
            Bắt đầu nhập
          </button>
        </div>
      )}

      {mode === "import" && wizardOpen && (
        <ImportWizard vault={vault} onClose={() => setWizardOpen(false)} />
      )}
      {mode === "export" && <ExportWorkspace vault={vault} />}
    </div>
  );
}
