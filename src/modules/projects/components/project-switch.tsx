"use client";

export function ProjectSwitch({ label, checked, disabled, onChange }: {
  label: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void;
}) {
  return <button type="button" role="switch" aria-checked={checked} disabled={disabled} className="project-switch-row" onClick={() => onChange(!checked)}>
    <span>{label}</span><span className="project-switch-track" aria-hidden="true"><span /></span>
  </button>;
}
