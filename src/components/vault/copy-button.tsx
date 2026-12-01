"use client";

import {
  useEffect,
  useRef,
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
  const running = useRef(false);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); }; }, []);

  async function copy(): Promise<void> {
    if (disabled || running.current) return;
    running.current = true;
    let ok = false;
    try { ok = await onCopy(); } catch { ok = false; }
    running.current = false;
    if (!mounted.current) return;
    setDone(ok);
    setFailed(!ok);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setDone(false); setFailed(false); }, 2000);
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
