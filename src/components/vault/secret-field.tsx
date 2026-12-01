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
import { useItemLinks } from "./link-context";
import { copyCredential } from "./copy-credential";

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
  const context = useItemLinks();
  useCloseOnBackground(() => setVisible(false));

  async function copy(): Promise<boolean> {
    if (!value || !canUse() || (confirmCopy && !confirmCopy()) || !canUse()) return false;

    return copyCredential(value, canUse, context?.vault.getSessionGeneration);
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
