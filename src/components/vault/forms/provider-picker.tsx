"use client";

import { useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { PROVIDER_PRESETS, providerMark } from "@/modules/api-keys/utils/providers";
import { SSH_PROVIDER_PRESETS } from "@/modules/ssh/utils/ssh-providers";
import { PrivateSheet } from "../private-item-ui";
import { ProviderIcon } from "../provider-icon";
import { useItemLinks } from "../link-context";

const providers = [...PROVIDER_PRESETS, ...SSH_PROVIDER_PRESETS.filter((entry) => !PROVIDER_PRESETS.some((preset) => preset.name === entry.name)).map((entry) => ({ ...entry, group: "Hosting & Infrastructure" }))];
const groups = ["Development", "Database", "Hosting & Infrastructure", "AI & LLM", "Social Media & Automation"];
const labels: Record<string, string> = { "Hosting & Infrastructure": "Hosting & VPS", "Social Media & Automation": "Social & Automation" };

/** Local registry only. Selecting a provider changes public metadata, never credentials. */
export function ProviderPicker({ id, label = "Dịch vụ", value, onChange, required = false }: {
  id: string; label?: string; value: string; onChange: (value: string) => void; required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const context = useItemLinks();
  const usable = () => !context || context.vault.canUse();
  const select = (name: string) => {
    if (!usable()) return;
    onChange(name); setOpen(false); setQuery("");
  };
  const matches = providers.filter((entry) => entry.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="private-input-group provider-field">
    <label htmlFor={id}>{label}</label>
    <div className="provider-input">
      <ProviderIcon label={value || "Dịch vụ"} mark={providerMark(value)} />
      <input id={id} value={value} required={required} maxLength={200} placeholder="Chọn hoặc nhập dịch vụ" onChange={(event) => { if (usable()) onChange(event.target.value); }} />
      <button type="button" className="icon-button" aria-label={`Chọn ${label.toLowerCase()}`} onClick={() => { if (usable()) setOpen(true); }}><ChevronDown size={18} /></button>
    </div>
    {open && <PrivateSheet title="Chọn dịch vụ" className="credential-picker-sheet" onClose={() => { setOpen(false); setQuery(""); }} navigation={<header className="credential-picker-header"><h2>Chọn dịch vụ</h2><button type="button" onClick={() => { setOpen(false); setQuery(""); }}>Xong</button></header>}>
      <label className="credential-search"><Search size={18} /><input autoFocus type="search" aria-label="Tìm dịch vụ" placeholder="Tìm dịch vụ…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="provider-results">{groups.map((group) => {
        const entries = matches.filter((entry) => entry.group === group);
        if (!entries.length) return null;
        return <section key={group}><h3>{labels[group] ?? group}</h3><div className="provider-choices">{entries.map((entry) => <button type="button" key={entry.name} aria-pressed={value === entry.name} onClick={() => select(entry.name)}><ProviderIcon label={entry.name} mark={entry.mark} /><span>{entry.name}</span>{value === entry.name && <Check size={16} />}</button>)}</div></section>;
      })}</div>
      {query.trim() && !providers.some((entry) => entry.name.toLowerCase() === query.trim().toLowerCase()) && <button type="button" className="credential-custom-provider" onClick={() => select(query.trim())}>Dùng “{query.trim()}” · Dịch vụ tùy chỉnh</button>}
    </PrivateSheet>}
  </div>;
}
