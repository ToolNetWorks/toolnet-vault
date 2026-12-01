"use client";

import {
  useEffect,
  useState,
  type ChangeEvent,
} from "react";

import {
  Upload,
} from "lucide-react";
import { useItemLinks } from "@/components/vault/link-context";

import {
  MAX_SSH_KEY_BYTES,
} from "@/core/vault/schema/limits";

import {
  detectKeyFormat,
  isPrivateKeyFormat,
  isPublicKeyFormat,
  keyFormatLabel,
  readKeyFile,
  sshPublicFingerprint,
  validateKeyText,
} from "../utils/ssh-key-validation";

interface Props {
  kind: "private" | "public";
  id: string;
  value: string;
  busy: boolean;
  onValueChange: (value: string) => void;
}

export function SshKeyImport({
  kind,
  id,
  value,
  busy,
  onValueChange,
}: Props) {
  const [message, setMessage] = useState("");
  const context = useItemLinks();
  const [fingerprint, setFingerprint] = useState(
    "",
  );

  useEffect(() => {
    let active = true;

    if (!value || !isPublicKeyFormat(
      detectKeyFormat(value),
    )) {
      return () => {
        active = false;
      };
    }

    void sshPublicFingerprint(value).then(
      (result) => {
        if (active) {
          setFingerprint(result ?? "");
        }
      },
    );

    return () => {
      active = false;
    };
  }, [value]);

  async function importFile(
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy || context && !context.vault.canUse()) return;

    setMessage("");
    const generation = context?.vault.getSessionGeneration();
    const result = await readKeyFile(file);
    if (context && (!context.vault.canUse() || context.vault.getSessionGeneration() !== generation)) return;

    if (!result.ok) {
      setMessage(result.reason);
      return;
    }

    const validated = validateKeyText(result.text);
    if (!validated.ok) {
      setMessage(validated.reason);
      return;
    }

    onValueChange(result.text);
    const format = detectKeyFormat(result.text);
    setMessage(
      `${keyFormatLabel(format)} · ${validated.bytes} bytes`,
    );
  }

  const format = value
    ? detectKeyFormat(value)
    : "unknown";

  return (
    <div className="ssh-key-import">
      <div className="ssh-key-import-controls">
        <label
          className="secondary-button"
          htmlFor={`${id}-file`}
        >
          <Upload size={15} />
          Nhập từ file
        </label>

        <input
          id={`${id}-file`}
          type="file"
          className="ssh-file-input"
          accept=".pem,.key,.pub,.txt,text/plain"
          disabled={busy}
          onChange={(event) => {
            void importFile(event);
          }}
        />
      </div>

      <p className="form-help">
        {value
          ? `${keyFormatLabel(format)} · tối đa ${MAX_SSH_KEY_BYTES} bytes · nội dung giữ nguyên.`
          : kind === "private"
            ? "Dán khóa riêng hoặc nhập file từ thiết bị. Không giải mã khóa được mã hóa."
            : "Dán khóa công khai hoặc nhập file từ thiết bị."}
      </p>

      {format !== "unknown" &&
        (isPrivateKeyFormat(format) ||
          isPublicKeyFormat(format)) && (
          <p className="form-help">
            Định dạng: {keyFormatLabel(format)}
          </p>
        )}

      {fingerprint && (
        <p className="form-help">
          SHA-256: <code>{fingerprint}</code>
        </p>
      )}

      {message && (
        <p className="form-help" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
