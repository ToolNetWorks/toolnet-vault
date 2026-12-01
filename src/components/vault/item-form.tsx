"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Eye, EyeOff, LockKeyhole } from "lucide-react";
import type { ItemRelationship, Project, ServiceGroup, VaultItem } from "@/core/vault/schema/types";
import { itemTitle } from "@/core/vault/selectors/selectors";
import { PrivateSheet, useCloseOnBackground } from "./private-item-ui";
import { useItemLinks } from "./link-context";
import { SelectionPicker } from "./forms/selection-picker";
import { PROJECT_ITEM_TYPES, itemService } from "@/modules/projects/utils/workspace";

export const ItemDraftContext = createContext<{
  projects: Project[]; projectIds: string[]; setProjectIds: (ids: string[]) => void;
  items: VaultItem[]; links: ItemRelationship[]; linkedIds: string[]; setLinkedIds: (ids: string[]) => void;
  shared?: boolean;
  groups?: ServiceGroup[]; groupIds?: string[]; setGroupIds?: (ids: string[]) => void;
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
  const signature = JSON.stringify([draft, selection?.projectIds, selection?.linkedIds, selection?.groupIds]);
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
  return collapsed ? <details className="item-form-section item-advanced"><summary><span>{title}</span><ChevronDown size={17} /></summary><div className="item-section-fields">{children}</div></details>
    : <section className="item-form-section"><h3>{title}</h3><div className="item-section-fields">{children}</div></section>;
}

export function LinkedDataFields() {
  const draft = useContext(ItemDraftContext);
  if (!draft) return <p className="form-help">Có thể quản lý liên kết sau khi lưu mục.</p>;
  return <>{draft.links.length > 0 && <p className="form-help">{draft.links.length} quan hệ hiện có được giữ nguyên. Quản lý từng quan hệ trong chi tiết mục.</p>}
    <SelectionPicker label="dữ liệu liên kết" options={draft.items.map((item) => ({ id: item.id, title: itemTitle(item), subtitle: `${PROJECT_ITEM_TYPES.find((entry) => entry.type === item.type)?.label} · ${itemService(item)}` }))} selected={draft.linkedIds} onChange={draft.setLinkedIds} empty="Chưa có mục khác để liên kết." />
  </>;
}

export function ItemForm({ title, busy, onClose, onSubmit, error, main, credential, projects, linked, advanced, saveLabel }: {
  title: string; busy: boolean; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  error?: string; main: ReactNode; credential: ReactNode; projects: ReactNode; linked?: ReactNode; advanced: ReactNode; saveLabel: string;
}) {
  const draft = useContext(ItemDraftContext);
  const id = useId();
  const submitting = useRef(false);
  const [saving, setSaving] = useState(false);
  const errorElement = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!error) return;
    errorElement.current?.scrollIntoView({ block: "center" });
    errorElement.current?.focus({ preventScroll: true });
  }, [error]);
  const disabled = busy || saving;
  const close = () => { if (!disabled) onClose(); };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || busy) return;
    submitting.current = true; setSaving(true);
    try { await onSubmit(event); }
    finally { submitting.current = false; setSaving(false); }
  }
  return <PrivateSheet title={title} className="credential-form-sheet" onClose={close} navigation={<header className="credential-form-header"><button type="button" disabled={disabled} onClick={close}>Hủy</button><h2>{title}</h2><button type="submit" form={id} className="credential-save" disabled={disabled} aria-label={saveLabel}>{disabled ? "Đang lưu…" : "Lưu"}</button></header>}>
    <form id={id} className="vault-form password-form unified-item-form" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} onSubmit={(event) => void submit(event)} onInvalidCapture={(event) => {
      // Native validation must focus an invalid field even inside a collapsed section.
      let parent = (event.target as HTMLElement).parentElement;
      while (parent) { if (parent instanceof HTMLDetailsElement) parent.open = true; parent = parent.parentElement; }
    }}>
      <fieldset disabled={disabled} className="private-form-fields">
        {draft?.shared && <p className="project-shared-notice">Mục dùng chung · Thay đổi áp dụng cho tất cả {draft.projectIds.length} Projects đang sử dụng mục này.</p>}
        <FormSection title="Thông tin chính">{main}</FormSection>
        <FormSection title="Thông tin xác thực">{credential}</FormSection>
        <FormSection title="Projects & nhóm dịch vụ">{projects}</FormSection>
        <FormSection title="Dữ liệu liên kết" collapsed>{linked}<LinkedDataFields /></FormSection>
        <FormSection title="Thông tin nâng cao" collapsed>{advanced}</FormSection>
        {error && <p ref={errorElement} tabIndex={-1} className="form-error" role="alert">{error}</p>}
        <p className="credential-form-footer"><LockKeyhole size={13} aria-hidden="true" />Được mã hóa trong Vault khi lưu</p>
      </fieldset>
    </form>
  </PrivateSheet>;
}

export function FormField({ id, label, value, onChange, secret = false, multiline = false, type = "text", required = false, maxLength, list, placeholder, step }: {
  id: string; label: string; value: string; onChange: (value: string) => void; secret?: boolean; multiline?: boolean;
  type?: string; required?: boolean; maxLength?: number; list?: string; placeholder?: string; step?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [invalid, setInvalid] = useState("");
  const links = useItemLinks();
  const common = { id, value, required, maxLength, placeholder, "aria-invalid": Boolean(invalid), "aria-describedby": invalid ? `${id}-error` : undefined, autoComplete: "off", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, onInvalid: (event: React.InvalidEvent<HTMLInputElement | HTMLTextAreaElement>) => setInvalid(event.currentTarget.validity.valueMissing ? `Vui lòng nhập ${label.toLowerCase()}.` : `Vui lòng kiểm tra ${label.toLowerCase()}.`), onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setInvalid(""); onChange(event.target.value); } };
  return <div className="private-input-group"><label htmlFor={id}>{label}</label><div className={secret ? "password-field secret-textarea" : undefined}>
    {multiline ? <textarea {...common} rows={secret && !visible ? 2 : 4} className={secret && !visible ? "secret-hidden" : undefined} /> : <input {...common} list={list} step={step} type={secret && !visible ? "password" : type} inputMode={type === "url" ? "url" : type === "email" ? "email" : undefined} />}
    {secret && <button type="button" className="icon-button" aria-label={`${visible ? "Ẩn" : "Hiện"} ${label}`} onClick={() => { if (!links || links.vault.canUse()) setVisible(!visible); }}>{visible ? <EyeOff size={16} /> : <Eye size={16} />}</button>}
  </div>{invalid && <p id={`${id}-error`} className="form-error" role="alert">{invalid}</p>}</div>;
}
