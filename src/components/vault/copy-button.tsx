"use client";

import {
  useState,
} from "react";

import {
  Copy,
  Check,
} from "lucide-react";

interface Props {
  label: string;
  onCopy: () => Promise<boolean>;
  disabled?: boolean;
  compact?: boolean;
}

export function CopyButton({
  label,
  onCopy,
  disabled = false,
  compact = false,
}: Props) {
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy(): Promise<void> {
    if (disabled) return;
    let ok = false;
    try { ok = await onCopy(); } catch { ok = false; }
    setDone(ok);
    setFailed(!ok);
    window.setTimeout(() => setDone(false), 1600);
  }

  return (
    <><button
      type="button"
      className="icon-button"
      aria-label={`Sao chép ${label}`}
      disabled={disabled}
      onClick={() => {
        void copy();
      }}
    >
      {done
        ? <Check size={compact ? 14 : 16} />
        : <Copy size={compact ? 14 : 16} />}
    </button><span className="copy-feedback" role="status">{done ? `Đã sao chép ${label}` : failed ? `Không thể sao chép ${label}` : ""}</span></>
  );
}
