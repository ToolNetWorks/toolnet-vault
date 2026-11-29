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

  async function copy(): Promise<void> {
    if (disabled || !(await onCopy())) return;
    setDone(true);
    window.setTimeout(() => setDone(false), 1600);
  }

  return (
    <button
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
    </button>
  );
}
