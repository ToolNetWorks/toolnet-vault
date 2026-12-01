import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import type { ReactNode, Ref } from "react";

interface Props {
  icon: LucideIcon;
  label: string;
  description?: string;
  value?: ReactNode;
  onClick?: () => void;
  control?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  chevron?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
}

/** Shared touch-sized row for the Settings index and detail screens. */
export function SettingsRow({
  icon: Icon,
  label,
  description,
  value,
  onClick,
  control,
  danger = false,
  disabled = false,
  chevron = true,
  buttonRef,
}: Props) {
  const content = (
    <>
      <span className={`settings-row-icon${danger ? " danger" : ""}`}>
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="settings-row-copy">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      {control ?? (
        <span className="settings-row-trailing">
          {value && <span className="settings-row-value">{value}</span>}
          {onClick && chevron && <ChevronRight size={17} aria-hidden="true" />}
        </span>
      )}
    </>
  );

  if (!onClick) {
    return <div className={`settings-row unified-settings-row${danger ? " danger" : ""}`}>{content}</div>;
  }

  return (
    <button
      type="button"
      ref={buttonRef}
      className={`settings-row unified-settings-row${danger ? " danger" : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      {content}
    </button>
  );
}
