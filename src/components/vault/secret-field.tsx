"use client";

import {
  useState,
  type ReactNode,
} from "react";

import {
  Eye,
  EyeOff,
} from "lucide-react";

import {
  CopyButton,
} from "./copy-button";
import { useCloseOnBackground } from "./private-item-ui";

export const SECRET_MASK = "••••••••••••";

interface Props {
  label: string;
  value: string;
  canUse: () => boolean;
  multiline?: boolean;
  confirmCopy?: () => boolean;
  renderValue?: (value: string) => ReactNode;
}

export function SecretField({
  label,
  value,
  canUse,
  multiline = false,
  confirmCopy,
  renderValue,
}: Props) {
  const [visible, setVisible] = useState(false);
  useCloseOnBackground(() => setVisible(false));

  async function copy(): Promise<boolean> {
    if (!value || !canUse() || (confirmCopy && !confirmCopy()) || !canUse()) return false;

    try {
      await navigator.clipboard.writeText(value);
      // A lock may have happened during the async clipboard write.
      if (!canUse()) return false;
      return true;
    } catch {
      return false;
    }
  }

  if (!value) return null;

  return (
    <div className="detail-field">
      <span>{label}</span>

      <div className="detail-secret">
        {visible && renderValue ? renderValue(value) : multiline ? (
          <pre className="secret-multiline">
            {visible ? value : SECRET_MASK}
          </pre>
        ) : (
          <code>{visible ? value : SECRET_MASK}</code>
        )}

        <button
          type="button"
          className="icon-button"
          aria-label={
            visible ? `Ẩn ${label}` : `Hiện ${label}`
          }
           onClick={() => { if (canUse()) setVisible(!visible); }}
        >
          {visible
            ? <EyeOff size={16} />
            : <Eye size={16} />}
        </button>

        <CopyButton
          label={label}
          onCopy={copy}
          compact
        />
      </div>
    </div>
  );
}
