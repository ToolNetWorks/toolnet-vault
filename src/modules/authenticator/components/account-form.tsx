"use client";
import { useContext, useId, useState, type FormEvent } from "react";
import { FolderClosed } from "lucide-react";
import { useItemLinks, useRelatedProvider } from "@/components/vault/link-context";
import { FormField, ItemDraftContext, useItemForm } from "@/components/vault/item-form";
import { PrivateSheet } from "@/components/vault/private-item-ui";
import { validateAccount } from "@/core/vault/data";
import type { TotpItem } from "@/core/vault/schema/types";
import type { TotpAlgorithm } from "../types";

interface Props { initial?: TotpItem; busy: boolean; canUse?: () => boolean; onClose: () => void; onSave: (account: TotpItem) => Promise<void> }
export function AccountForm({ initial, busy, canUse, onClose: dismiss, onSave }: Props) {
  const provider = useRelatedProvider();
  const links = useItemLinks();
  const draft = useContext(ItemDraftContext);
  const formId = useId();
  const [issuer, setIssuer] = useState(initial?.issuer ?? provider);
  const [account, setAccount] = useState(initial?.account ?? "");
  const [secret, setSecret] = useState(initial?.secret ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [tags, setTags] = useState((initial?.tags ?? []).join(", "));
  const [algorithm, setAlgorithm] = useState<TotpAlgorithm>(initial?.algorithm ?? "SHA-1");
  const [digits, setDigits] = useState<6 | 8>(initial?.digits ?? 6);
  const [period, setPeriod] = useState(initial?.period ?? 30);
  const [error, setError] = useState("");
  const usable = canUse ?? links?.vault.canUse ?? (() => true);
  const onClose = useItemForm([issuer, account, secret, category, tags, algorithm, digits, period], dismiss, usable);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !usable()) return;
    setError("");
    try {
      const now = Date.now();
      const item: TotpItem = { ...initial, id: initial?.id ?? crypto.randomUUID(), type: "totp", ...(initial ? {} : { title: issuer.trim() }), issuer: issuer.trim(), account: account.trim(), secret: initial && secret === initial.secret ? initial.secret : secret.toUpperCase().replace(/\s+/g, "").replace(/=+$/, ""), category: category.trim(), algorithm, digits, period, favorite: initial?.favorite ?? false, createdAt: initial?.createdAt ?? now, updatedAt: now,
        ...(initial?.tags !== undefined || tags ? { tags: initial && tags === initial.tags?.join(", ") ? initial.tags : [...new Set(tags.split(",").map((tag) => tag.trim()).filter(Boolean))] } : {}),
      };
      validateAccount(item); await onSave(item);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu tài khoản."); }
  }
  const title = initial ? "Sửa mã xác thực" : "Thêm mã xác thực";
  const selected = draft?.projects.filter((project) => draft.projectIds.includes(project.id)) ?? [];
  return <PrivateSheet className="auth-sheet auth-form-sheet" title={title} onClose={onClose} navigation={<div className="auth-form-header"><button type="button" className="auth-text-button" onClick={onClose}>Hủy</button><h2>{title}</h2><button type="submit" form={formId} className="auth-text-button auth-save" disabled={busy}>{busy ? "Đang lưu…" : "Lưu"}</button></div>}>
    <form id={formId} className="vault-form auth-form unified-item-form" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} onSubmit={submit} onInvalidCapture={(event) => { let node = (event.target as HTMLElement).parentElement; while (node) { if (node instanceof HTMLDetailsElement) node.open = true; node = node.parentElement; } }}>
      <fieldset disabled={busy}>
        {draft?.shared && <p className="form-help">Tài khoản dùng chung. Thay đổi áp dụng cho tất cả dự án liên quan.</p>}
        <div className="auth-form-fields"><FormField id="issuer" label="Dịch vụ" value={issuer} onChange={setIssuer} placeholder="Ví dụ: GitHub" required maxLength={100} /><FormField id="account" label="Tên tài khoản hoặc email" value={account} onChange={setAccount} required maxLength={200} /><FormField id="secret" label="Khóa thiết lập (Secret Key)" value={secret} onChange={setSecret} secret required maxLength={1024} /></div>
        {draft && <details className="auth-project-selection"><summary><FolderClosed size={18} /><span>Dự án<small>{selected.length ? selected.map((project) => project.name).join(", ") : "Chọn dự án · tùy chọn"}</small></span><span>{selected.length || "+"}</span></summary><div>{draft.projects.map((project) => <label className="auth-check-row" key={project.id}><input type="checkbox" checked={draft.projectIds.includes(project.id)} onChange={(event) => draft.setProjectIds(event.target.checked ? [...draft.projectIds, project.id] : draft.projectIds.filter((id) => id !== project.id))} /><span>{project.name}</span></label>)}{!draft.projects.length && <p className="form-help">Bạn có thể thêm dự án sau.</p>}</div></details>}
        <details className="auth-advanced"><summary>Thông tin nâng cao</summary><div className="auth-form-fields">
          <div className="auth-field-pair"><div><label htmlFor="algorithm">Thuật toán</label><select id="algorithm" value={algorithm} onChange={(event) => setAlgorithm(event.target.value as TotpAlgorithm)}>{["SHA-1", "SHA-256", "SHA-512"].map((value) => <option key={value}>{value}</option>)}</select></div><div><label htmlFor="digits">Số chữ số</label><select id="digits" value={digits} onChange={(event) => setDigits(event.target.value === "8" ? 8 : 6)}><option value="6">6 chữ số</option><option value="8">8 chữ số</option></select></div></div>
          <div><label htmlFor="period">Chu kỳ (giây)</label><input id="period" type="number" inputMode="numeric" min={1} max={300} required value={period} onChange={(event) => setPeriod(Number(event.target.value))} /></div>
          <FormField id="category" label="Danh mục" value={category} onChange={setCategory} maxLength={100} /><FormField id="totp-tags" label="Nhãn, cách nhau bằng dấu phẩy" value={tags} onChange={setTags} maxLength={2000} />
        </div></details>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  </PrivateSheet>;
}
