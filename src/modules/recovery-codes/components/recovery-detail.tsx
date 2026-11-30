"use client";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";

import { useState } from "react";
import type { RecoveryCodesItem, PasswordItem, TotpItem } from "@/core/vault/schema/types";
import { PrivateSheet, DetailMetadata, DeleteConfirmation, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { SecretField } from "@/components/vault/secret-field";
import { PlaintextExport } from "@/components/vault/plaintext-export";
import { copyPlaintext, recoveryExportText, RECOVERY_INDEPENDENT_WARNING } from "../utils/recovery-export";
import { recoveryEntries, markRecoveryCode, newRecoveryEntries, type IdentifiedRecoveryCode } from "../utils/recovery-validation";
import { recoveryStatus, nextUnusedCode } from "../utils/recovery-status";
import { RecoveryCodeRow } from "./recovery-code-row";
import { RecoveryImport } from "./recovery-import";

export function RecoveryDetail({ item, password, totp, busy, canUse, onClose, onEdit, onDelete, onDuplicate, onFavorite, onSaveCodes, onOpenPassword, onOpenAuthenticator, error }: { item: RecoveryCodesItem; password?: PasswordItem; totp?: TotpItem; busy: boolean; canUse: () => boolean; onClose: () => void; onEdit: () => void; onDelete: () => void; onDuplicate: () => void; onFavorite: () => void; onSaveCodes: (codes: IdentifiedRecoveryCode[]) => Promise<boolean>; onOpenPassword: (id: string) => void; onOpenAuthenticator: (id?: string) => void; error?: string }) {
  const [filter, setFilter] = useState("all");
  const [replace, setReplace] = useState(false);
  const [message, setMessage] = useState("");
  const [replaceGeneration, setReplaceGeneration] = useState(0);
  useCloseOnBackground(onClose);
  const entries = recoveryEntries(item);
  const status = recoveryStatus(entries);
  const next = nextUnusedCode(entries);
  async function copy(content: string) {
    try {
      if (await copyPlaintext(content, canUse, () => window.confirm("Sao chép mã plaintext vào clipboard? Sao chép KHÔNG đồng nghĩa mã đã được sử dụng."))) setMessage("Đã sao chép mã. Trạng thái Used không thay đổi.");
    } catch { setMessage("Không thể sao chép."); }
  }
  return <PrivateSheet title={item.title} onClose={onClose} error={error}>
    <div className="detail-actions"><button className="secondary-button" disabled={busy} onClick={() => { if (canUse()) onEdit(); }}>Chỉnh sửa</button><button className="secondary-button" disabled={busy} onClick={onDuplicate}>Nhân bản</button><button className="secondary-button" disabled={busy} aria-pressed={item.favorite} onClick={onFavorite}>Yêu thích</button><DeleteConfirmation busy={busy} canUse={canUse} onDelete={onDelete} /></div>
    <p>{item.provider} · {item.service} · {item.account}</p><p>{item.username} · {item.email}</p>
    <DetailMetadata item={item} />
    <p>Tổng {status.total} mã · Còn {status.remaining} · Đã dùng {status.used} · <strong>{status.label}</strong></p>
    {status.level !== "enough" && <p className="password-banner" role="status">Hãy tạo bộ Recovery Codes mới tại dịch vụ tương ứng. Vault không tự tạo hoặc xác minh mã.</p>}
    <p>Ngày tạo bộ mã (tự khai báo): {item.generatedAt || "Chưa khai báo"}</p>
    <SecretField label="Ghi chú khôi phục" value={item.notes} canUse={canUse} multiline />
    <div className="detail-actions">
      {password ? <button className="secondary-button" onClick={() => { if (canUse()) onOpenPassword(password.id); }}>Mở Password: {password.title}</button> : item.passwordId ? <p role="status">Liên kết Password không còn tồn tại. Chỉnh sửa để chọn lại.</p> : <p>Không liên kết Password.</p>}
      {totp ? <button className="secondary-button" onClick={() => { if (canUse()) onOpenAuthenticator(totp.id); }}>Mở Authenticator: {totp.issuer} · {totp.account}</button> : item.totpId ? <p role="status">Liên kết Authenticator không còn tồn tại. Chỉnh sửa để chọn lại.</p> : <p>Không liên kết Authenticator.</p>}
    </div>
    <p className="form-help">Used là trạng thái do bạn quản lý, không phải kết quả xác minh từ nhà cung cấp. Copy không tự đánh dấu đã dùng. Clipboard xuất plaintext; hãy cẩn thận khi sao chép từng mã.</p>
    <div className="detail-actions"><button className="secondary-button" disabled={!next || busy} onClick={() => { if (next) void copy(next.code); }}>Copy mã chưa sử dụng tiếp theo</button><button className="secondary-button" disabled={!status.remaining || busy} onClick={() => void copy(recoveryExportText(entries, true))}>Copy các mã chưa sử dụng</button></div>
    <label htmlFor="recovery-code-filter">Lọc mã</label><select id="recovery-code-filter" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">Tất cả</option><option value="unused">Chưa sử dụng</option><option value="used">Đã sử dụng</option></select>
    {entries.map((entry, index) => (filter === "all" || entry.used === (filter === "used")) && <RecoveryCodeRow key={entry.id} entry={entry} number={index + 1} busy={busy} canUse={canUse} onUsed={() => void onSaveCodes(markRecoveryCode(entries, entry.id, !entry.used))} />)}
    <section className="copy-tools"><h3>Bộ mã mới từ nhà cung cấp</h3><button className="secondary-button" disabled={busy} onClick={() => { if (!canUse()) return; setReplace(!replace); setReplaceGeneration((n) => n + 1); }}>Thay bộ mã</button>
      {replace && <RecoveryImport key={replaceGeneration} replacementCount={entries.length} busy={busy} canUse={canUse} onCancel={() => setReplace(false)} onApply={(codes) => {
        if (!canUse()) return;
        void onSaveCodes(newRecoveryEntries(codes)).then((ok) => { if (ok) setReplace(false); });
      }} />}
    </section>
    <PlaintextExport content={recoveryExportText(entries)} canUse={canUse} busy={busy} />
    {message && <p className="form-help" role="status">{message}</p>}
    <p className="password-banner">{RECOVERY_INDEPENDENT_WARNING}</p>
    <LinkedItemsPanel itemId={item.id} />
  </PrivateSheet>;
}
