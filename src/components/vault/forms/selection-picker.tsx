"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { ProviderIcon } from "../provider-icon";

export interface SelectionOption { id: string; title: string; subtitle?: string; mark?: string; disabled?: boolean }

/** Searchable, explicit multi-selection. Only metadata is passed to this UI. */
export function SelectionPicker({ label, options, selected, onChange, empty, disabled = false }: {
  label: string; options: SelectionOption[]; selected: string[]; onChange: (ids: string[]) => void; empty: string; disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const results = options.filter((entry) => `${entry.title} ${entry.subtitle ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="credential-selection-picker">
    <label className="credential-search"><Search size={17} /><input type="search" aria-label={`Tìm ${label}`} placeholder={`Tìm ${label}…`} value={query} disabled={disabled} onChange={(event) => setQuery(event.target.value)} /></label>
    <div className="credential-selection-list" role="group" aria-label={label}>
      {results.map((entry) => <label className="credential-selection-row" key={entry.id}>
        {entry.mark && <ProviderIcon label={entry.title} mark={entry.mark} />}
        <span><strong>{entry.title}</strong>{entry.subtitle && <small>{entry.subtitle}</small>}</span>
        <input type="checkbox" aria-label={entry.title} checked={selected.includes(entry.id)} disabled={disabled || entry.disabled} onChange={(event) => onChange(event.target.checked ? [...selected, entry.id] : selected.filter((id) => id !== entry.id))} />
      </label>)}
      {!results.length && <p className="form-help">{query ? "Không tìm thấy kết quả." : empty}</p>}
    </div>
  </div>;
}
