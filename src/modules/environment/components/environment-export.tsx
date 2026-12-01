"use client";

import {
  useState,
} from "react";

import {
  Copy,
  Download,
  FileText,
} from "lucide-react";

import {
  downloadEnvFile,
  fullEnvText,
} from "../utils/env-export";

import type {
  ParsedEnv,
} from "../utils/env-parser";

import {
  buildSafeTemplate,
} from "../utils/env-template";
import { copyCredential } from "@/components/vault/copy-credential";
import { useItemLinks } from "@/components/vault/link-context";

interface Props {
  parsed: ParsedEnv;
  filename: string;
  busy: boolean;
  canUse: () => boolean;
}

export function EnvironmentExport({
  parsed,
  filename,
  busy,
  canUse,
}: Props) {
  const [message, setMessage] = useState("");
  const context = useItemLinks();

  async function copyAll(): Promise<void> {
    if (busy || !canUse()) return;
    const generation = context?.vault.getSessionGeneration();
    const ok = await copyCredential(fullEnvText(parsed), canUse, context?.vault.getSessionGeneration);
    if (canUse() && (!context || context.vault.getSessionGeneration() === generation)) setMessage(ok ? "Đã sao chép toàn bộ ENV" : "Không thể sao chép");
  }

  function downloadRaw(): void {
    if (busy || !canUse()) return;
    const confirmed = window.confirm(
      "File ENV sẽ không được mã hóa. Chỉ tải xuống nếu bạn hiểu rủi ro và lưu ở nơi an toàn. Tiếp tục?",
    );
    if (!confirmed) return;

    downloadEnvFile(
      fullEnvText(parsed),
      filename,
    );
    setMessage("Đã tải file ENV plaintext");
  }

  function downloadTemplate(): void {
    if (busy || !canUse()) return;
    const template = buildSafeTemplate(parsed);
    const name = filename.includes(".example")
      ? filename
      : filename.startsWith(".env")
        ? ".env.example"
        : `${filename}.example`;
    downloadEnvFile(template, name);
    setMessage(
      "Đã tải template không chứa giá trị và comment",
    );
  }

  return (
    <section className="copy-tools env-export">
      <h3>Export & Copy</h3>

      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={() => {
          void copyAll();
        }}
      >
        <Copy size={16} />
        Copy toàn bộ ENV
      </button>

      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={downloadRaw}
      >
        <Download size={16} />
        Tải file .env (plaintext)
      </button>

      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={downloadTemplate}
      >
        <FileText size={16} />
        Tải .env.example an toàn
      </button>

      {message && (
        <p className="form-help" role="status">
          {message}
        </p>
      )}

      <p className="form-help">
        Export plaintext là thao tác riêng, khác Backup mã
        hóa của Vault. Không tạo file tạm trên server, không
        đưa nội dung vào URL và Object URL được thu hồi sau
        khi tải.
      </p>
    </section>
  );
}
