"use client";

import { Check } from "lucide-react";

export function ProjectFilterGroup<T extends string>({ label, title, value, options, onChange }: {
  label: string; title: string; value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return <div role="radiogroup" aria-label={label} onKeyDown={(event) => {
    if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(event.key)) return;
    const direction = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
    event.preventDefault();
    const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const index = controls.indexOf(document.activeElement as HTMLButtonElement);
    const next = controls[(index + direction + controls.length) % controls.length];
    next.focus(); next.click();
  }}>
    <h3>{title}</h3>
    {options.map((option) => <button type="button" role="radio" aria-checked={value === option.value} key={option.value} onClick={() => onChange(option.value)}>{option.label}{value === option.value && <Check size={18} />}</button>)}
  </div>;
}
