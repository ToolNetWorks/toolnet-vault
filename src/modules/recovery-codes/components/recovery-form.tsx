"use client";
import { useRelatedProvider } from "@/components/vault/link-context";

import { useState, type FormEvent } from "react";
import type { PasswordItem, RecoveryCodesItem, TotpItem } from "@/core/vault/schema/types";
import { validateVaultItem } from "@/core/vault/validation/validate";
import { MetadataFields, cleanTags } from "@/components/vault/metadata-fields";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField } from "@/components/vault/project-form-context";
import type { PrivateInput } from "@/components/vault/use-private-manager";
import { NOTE_CATEGORIES } from "@/modules/secure-notes/utils/secure-note-search";
import { RECOVERY_PROVIDERS, newRecoveryEntries, validateRecoveryCodes } from "../utils/recovery-validation";
import { RecoveryImport } from "./recovery-import";

export function RecoveryForm({ initial, passwords, totps, busy, canUse, onClose: dismiss, onSave }: { initial?: PrivateInput<RecoveryCodesItem>; passwords: PasswordItem[]; totps: TotpItem[]; busy: boolean; canUse: () => boolean; onClose: () => void; onSave: (input: PrivateInput<RecoveryCodesItem>) => Promise<void> }) {
  const relatedProvider = useRelatedProvider();
  const [form, setForm] = useState<PrivateInput<RecoveryCodesItem>>(initial ?? { type: "recovery_codes", title: "", service: relatedProvider, provider: relatedProvider, account: "", username: "", email: "", notes: "", codes: [], category: "", project: "", tags: [], favorite: false });
  const [manual, setManual] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const onClose = useItemForm([form, manual], dismiss, canUse);
  const patch = (input: Partial<PrivateInput<RecoveryCodesItem>>) => { if (canUse()) setForm({ ...form, ...input }); };
  function append(codes: string[]) {
    if (!canUse()) return;
    try {
      validateRecoveryCodes([...form.codes.map((entry) => entry.code), ...codes]);
      patch({ codes: [...form.codes, ...newRecoveryEntries(codes)] });
      setManual(""); setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể thêm mã."); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !canUse()) return;
    if (manual) { setError("Mã nhập thủ công chưa được thêm vào danh sách. Nhấn Thêm mã hoặc xóa trường đó."); return; }
    try {
      if (!form.codes.length) throw new Error("Cần ít nhất một mã khôi phục.");
      const input = { ...form, tags: cleanTags(form.tags) };
      validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 });
      await onSave(input);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu nhóm mã."); }
  }
  return <ItemForm title={initial ? "Chỉnh sửa Recovery Codes" : "Thêm Recovery Codes"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu Recovery Codes"
      main={<>
        <FormField id="recovery-title" label="Tiêu đề" value={form.title} onChange={(title) => patch({ title })} required maxLength={200} />
        <label htmlFor="recovery-provider">Provider (có thể nhập tùy chỉnh)</label><input id="recovery-provider" list="recovery-providers" value={form.provider ?? ""} onChange={(e) => patch({ provider: e.target.value })} />
        <datalist id="recovery-providers">{RECOVERY_PROVIDERS.map((provider) => <option key={provider} value={provider} />)}</datalist>
        {([['service', 'Dịch vụ'], ['account', 'Tài khoản'], ['username', 'Username'], ['email', 'Email']] as const).map(([field, label]) => <div className="private-input-group" key={field}><label htmlFor={`recovery-${field}`}>{label}</label><input id={`recovery-${field}`} required={field === "service"} value={form[field] ?? ""} onChange={(e) => patch({ [field]: e.target.value })} /></div>)}
      </>}
      projects={<ProjectField id="recovery-project" value={form.project} onChange={(project) => patch({ project })} />}
      linked={<>
        <label htmlFor="recovery-password">Password liên kết</label><select id="recovery-password" value={form.passwordId ?? ""} onChange={(e) => patch({ passwordId: e.target.value || undefined })}><option value="">Không liên kết</option>{passwords.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}{form.passwordId && !passwords.some((item) => item.id === form.passwordId) && <option value={form.passwordId}>Liên kết không còn tồn tại</option>}</select>
        <label htmlFor="recovery-totp">Authenticator liên kết</label><select id="recovery-totp" value={form.totpId ?? ""} onChange={(e) => patch({ totpId: e.target.value || undefined })}><option value="">Không liên kết</option>{totps.map((item) => <option key={item.id} value={item.id}>{item.issuer} · {item.account}</option>)}{form.totpId && !totps.some((item) => item.id === form.totpId) && <option value={form.totpId}>Liên kết không còn tồn tại</option>}</select>
      </>}
      advanced={<>
        <MetadataFields prefix="recovery" value={form} advancedOnly categories={NOTE_CATEGORIES} canUse={canUse} onChange={patch} />
        <label htmlFor="recovery-generated">Ngày tạo bộ mã (do bạn khai báo)</label><input id="recovery-generated" type="date" value={form.generatedAt ?? ""} onChange={(e) => patch({ generatedAt: e.target.value })} />
        <FormField id="recovery-notes" label="Ghi chú bảo mật" value={form.notes} onChange={(notes) => patch({ notes })} multiline />
      </>}
      credential={<>
        <label htmlFor="recovery-manual">Thêm từng mã</label><textarea id="recovery-manual" rows={2} className={visible ? undefined : "secret-hidden"} value={manual} autoCapitalize="none" spellCheck={false} onChange={(e) => { if (canUse()) setManual(e.target.value); }} />
        <button type="button" className="secondary-button" onClick={() => append([manual])}>Thêm mã</button>
        <button type="button" className="secondary-button" onClick={() => { if (canUse()) setVisible(!visible); }}>{visible ? "Ẩn mã trong editor" : "Hiện mã trong editor"}</button>
        <p className="form-help">{form.codes.length} / 100 mã. Chỉnh sửa không thay đổi ID hoặc trạng thái Used. Dùng Thay bộ mã trong chi tiết khi nhà cung cấp cấp bộ mới.</p>
        {form.codes.map((entry, index) => <div className="recovery-draft-entry" key={entry.id}><label htmlFor={`recovery-entry-${entry.id}`}>Mã {index + 1} · {entry.used ? "Đã sử dụng" : "Chưa sử dụng"}</label><textarea id={`recovery-entry-${entry.id}`} rows={2} className={visible ? undefined : "secret-hidden"} value={entry.code} autoCapitalize="none" spellCheck={false} onChange={(e) => {
          if (!canUse()) return;
          const id = entry.id?.startsWith("legacy-") ? crypto.randomUUID() : entry.id;
          patch({ codes: form.codes.map((code) => code.id === entry.id ? { ...code, id, code: e.target.value } : code) });
        }} /><button type="button" className="secondary-button" onClick={() => {
          if (!canUse() || !window.confirm("Xóa mã này khỏi bản chỉnh sửa?") || !canUse()) return;
          patch({ codes: form.codes.filter((code) => code.id !== entry.id) });
        }}>Xóa mã {index + 1}</button></div>)}
        <RecoveryImport canUse={canUse} busy={busy} onApply={append} />
      </>} />;
}
