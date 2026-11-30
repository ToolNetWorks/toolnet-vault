"use client";

import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { ItemRelationship, Project, VaultItem } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { PrivateSheet, useCloseOnBackground } from "./private-item-ui";
import { useItemLinks } from "./link-context";

export const ItemDraftContext = createContext<{
  projects: Project[]; projectIds: string[]; setProjectIds: (ids: string[]) => void;
  items: VaultItem[]; links: ItemRelationship[]; linkedIds: string[]; setLinkedIds: (ids: string[]) => void;
  shared?: boolean;
} | null>(null);
const alwaysUsable = () => true;

export function confirmItemNavigation(): boolean {
  return window.dispatchEvent(new Event("vault:before-navigate", { cancelable: true }));
}

/** Drafts live only in mounted React state. Lock/background disposal never prompts. */
export function useItemForm(draft: unknown, dismiss: () => void, canUse?: () => boolean) {
  const links = useItemLinks();
  const usable = canUse ?? links?.vault.canUse ?? alwaysUsable;
  const selection = useContext(ItemDraftContext);
  const signature = JSON.stringify([draft, selection?.projectIds, selection?.linkedIds]);
  const initial = useRef(signature);
  const current = useRef({ dirty: false, dismiss, usable });
  useEffect(() => { current.current = { dirty: signature !== initial.current, dismiss, usable }; }, [signature, dismiss, usable]);
  useCloseOnBackground(dismiss);
  useEffect(() => {
    const navigate = (event: Event) => {
      if (current.current.dirty && current.current.usable() && !window.confirm("Có thay đổi chưa lưu. Hủy bản nháp?")) event.preventDefault();
    };
    const unload = (event: BeforeUnloadEvent) => {
      if (current.current.dirty && current.current.usable()) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("vault:before-navigate", navigate);
    window.addEventListener("beforeunload", unload);
    return () => { window.removeEventListener("vault:before-navigate", navigate); window.removeEventListener("beforeunload", unload); };
  }, []);
  return () => {
    if (document.hidden || !current.current.usable() || !current.current.dirty || window.confirm("Có thay đổi chưa lưu. Hủy bản nháp?")) dismiss();
  };
}

export function FormSection({ title, children, collapsed = false }: { title: string; children: ReactNode; collapsed?: boolean }) {
  return collapsed ? <details className="item-form-section item-advanced"><summary>{title}</summary><div className="item-section-fields">{children}</div></details>
    : <section className="item-form-section"><h3>{title}</h3><div className="item-section-fields">{children}</div></section>;
}

export function LinkedDataFields() {
  const draft = useContext(ItemDraftContext);
  if (!draft) return <p className="form-help">Có thể quản lý liên kết sau khi lưu mục.</p>;
  return <><p className="form-help">Liên kết mục có sẵn (tùy chọn).</p>{draft.links.length > 0 && <p className="form-help">Các quan hệ hiện có được giữ nguyên. Quản lý từng quan hệ trong chi tiết mục.</p>}
    <select multiple aria-label="Dữ liệu liên kết" value={draft.linkedIds} onChange={(event) => draft.setLinkedIds([...event.target.selectedOptions].map((option) => option.value))}>
      {draft.items.map((item) => <option key={item.id} value={item.id}>{itemTitle(item)} · {item.type}</option>)}
    </select></>;
}

export function ItemForm({ title, busy, onClose, onSubmit, error, main, credential, projects, linked, advanced, saveLabel }: {
  title: string; busy: boolean; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  error?: string; main: ReactNode; credential: ReactNode; projects: ReactNode; linked?: ReactNode; advanced: ReactNode; saveLabel: string;
}) {
  const draft = useContext(ItemDraftContext);
  return <PrivateSheet title={title} onClose={onClose}>
    {draft?.shared && <p className="project-shared-notice">Thay đổi này áp dụng cho tất cả Projects đang sử dụng mục này.</p>}
    <form className="vault-form password-form unified-item-form" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} onSubmit={onSubmit} onInvalidCapture={(event) => {
      // Native validation must focus an invalid field even inside a collapsed section.
      let parent = (event.target as HTMLElement).parentElement;
      while (parent) { if (parent instanceof HTMLDetailsElement) parent.open = true; parent = parent.parentElement; }
    }}>
      <fieldset disabled={busy} className="private-form-fields">
        <FormSection title="Thông tin chính">{main}</FormSection>
        <FormSection title="Thông tin xác thực">{credential}</FormSection>
        <FormSection title="Projects">{projects}</FormSection>
        <FormSection title="Dữ liệu liên kết" collapsed>{linked}<LinkedDataFields /></FormSection>
        <FormSection title="Thông tin nâng cao" collapsed>{advanced}</FormSection>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions private-save-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Hủy</button><button type="submit" className="primary-button" disabled={busy}>{busy ? "Đang lưu…" : saveLabel}</button></div>
    </form>
  </PrivateSheet>;
}

export function FormField({ id, label, value, onChange, secret = false, multiline = false, type = "text", required = false, maxLength, list, placeholder, step }: {
  id: string; label: string; value: string; onChange: (value: string) => void; secret?: boolean; multiline?: boolean;
  type?: string; required?: boolean; maxLength?: number; list?: string; placeholder?: string; step?: string;
}) {
  const [visible, setVisible] = useState(false);
  const links = useItemLinks();
  const common = { id, value, required, maxLength, placeholder, autoComplete: "off", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value) };
  return <div className="private-input-group"><label htmlFor={id}>{label}</label><div className={secret ? "password-field secret-textarea" : undefined}>
    {multiline ? <textarea {...common} rows={secret && !visible ? 2 : 4} className={secret && !visible ? "secret-hidden" : undefined} /> : <input {...common} list={list} step={step} type={secret && !visible ? "password" : type} inputMode={type === "url" ? "url" : type === "email" ? "email" : undefined} />}
    {secret && <button type="button" className="icon-button" aria-label={`${visible ? "Ẩn" : "Hiện"} ${label}`} onClick={() => { if (!links || links.vault.canUse()) setVisible(!visible); }}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button>}
  </div></div>;
}
