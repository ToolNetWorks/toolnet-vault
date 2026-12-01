"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera, ChevronRight, FileLock2, Image as ImageIcon, KeyRound, LoaderCircle, ScanLine, Upload } from "lucide-react";
import { useItemLinks } from "@/components/vault/link-context";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { FormField } from "@/components/vault/item-form";
import { ProviderIcon } from "@/components/vault/provider-icon";
import type { TotpItem } from "@/core/vault/schema/types";
import { authenticator as parseAuthenticatorText } from "@/modules/import-export/adapters/authenticator";
import { normalizeImportBatch } from "@/modules/import-export/utils/import-normalization";
import { MAX_IMPORT_FILE_BYTES } from "@/modules/import-export/utils/import-limits";
import type { AuthenticatorAccount } from "../types";
import type { ImportResult } from "../import/types";
import { parseImport } from "../import/parser";
import { readQrImage } from "../import/qr-reader";
import { collectAuthenticatorBatch, previewAuthenticatorImport, type ImportBatchCollection } from "../import/deduplicate";
import { authenticatorProvider } from "../utils/presentation";
import { QrCamera } from "./qr-camera";

interface Props { existing: AuthenticatorAccount[]; busy: boolean; initialMode?: "scan" | "sources"; initialProjectIds?: string[]; onManual?: () => void; onClose: () => void; onSave: (accounts: AuthenticatorAccount[], projectIds?: string[]) => Promise<boolean> }
export function ImportPanel({ existing, busy, initialMode = "sources", initialProjectIds = [], onManual, onClose, onSave }: Props) {
  const context = useItemLinks();
  const [mode, setMode] = useState<"scan" | "sources" | "text" | "backup">(initialMode);
  const [uri, setUri] = useState("");
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [batchParts, setBatchParts] = useState<ImportBatchCollection | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [projectIds, setProjectIds] = useState<string[]>(initialProjectIds);
  const [backup, setBackup] = useState("");
  const [backupPassword, setBackupPassword] = useState("");
  const [baseIssuer, setBaseIssuer] = useState("");
  const [baseAccount, setBaseAccount] = useState("");
  const [error, setError] = useState("");
  const active = useRef(true);
  const operation = useRef(0);
  const initialGeneration = useRef(context?.vault.getSessionGeneration?.() ?? 0);
  const canUse = context?.vault.canUse;
  const generation = context?.vault.getSessionGeneration;
  const valid = useCallback(() => active.current && (!canUse || canUse()) && (!generation || generation() === initialGeneration.current), [canUse, generation]);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useCloseOnBackground(onClose);
  const prepared = useMemo(() => previewAuthenticatorImport(existing, result?.accounts ?? []), [existing, result]);
  const accept = useCallback((parsed: ImportResult) => {
    if (!valid()) return;
    setResult(parsed); setUri(""); setBackup(""); setBackupPassword(""); setError("");
    setSelected(new Set(previewAuthenticatorImport(existing, parsed.accounts).flatMap((entry, index) => entry.status === "new" ? [index] : [])));
  }, [existing, valid]);
  const processQr = useCallback((value: string) => {
    if (!valid()) return;
    setMode("sources"); setError("");
    try {
      const parsed = parseImport(value);
      const collected = collectAuthenticatorBatch(batchParts, parsed);
      setBatchParts(collected.collection);
      accept({ accounts: collected.accounts, skipped: collected.skipped, ...(collected.collection ? { batch: { size: collected.collection.size, index: parsed.batch!.index } } : {}) });
    }
    catch { setError(/^otpauth:\/\/hotp/i.test(value) ? "HOTP chưa được hỗ trợ. Hãy dùng tài khoản TOTP." : "QR không hợp lệ hoặc không phải mã xác thực được hỗ trợ."); }
  }, [accept, batchParts, valid]);
  const closeCamera = useCallback(() => setMode("sources"), []);
  async function readFile(file?: File, kind: "image" | "backup" = "image") {
    if (!file || busy || reading || !valid()) return;
    const token = ++operation.current;
    setReading(true); setError("");
    try {
      if (kind === "backup") {
        if (file.size > MAX_IMPORT_FILE_BYTES) throw new Error("File quá lớn.");
        const text = await file.text();
        if (valid() && token === operation.current) { setBackup(text); setMode("backup"); }
      } else { const text = await readQrImage(file); if (valid() && token === operation.current) processQr(text); }
    } catch { if (valid() && token === operation.current) setError(kind === "image" ? "Không đọc được QR. Hãy chọn ảnh rõ nét, tối đa 20 MB." : "Không thể đọc file backup."); }
    finally { if (active.current && token === operation.current) setReading(false); }
  }
  async function readText() {
    if (busy || reading || !valid()) return;
    if (mode === "backup") {
      const token = ++operation.current;
      setReading(true); setError("");
      try {
        const { parseToolNetBackup } = await import("@/modules/import-export/adapters/toolnet-vault");
        const parsed = await parseToolNetBackup(backup, backupPassword);
        if (!valid() || token !== operation.current) return;
        const batch = normalizeImportBatch(parsed.raw.filter((entry) => entry.targetType === "totp"), "toolnet-vault");
        accept({ accounts: batch.items.flatMap((entry) => entry.item?.type === "totp" && !entry.validationErrors.length ? [entry.item] : []), skipped: batch.items.filter((entry) => entry.validationErrors.length).length });
        setBatchParts(null);
      } catch { if (valid()) setError("Không thể giải mã backup. Kiểm tra file và mật khẩu của backup."); }
      finally { if (active.current && token === operation.current) { setReading(false); setBackupPassword(""); } }
      return;
    }
    if (uri.trim().startsWith("otpauth-migration://")) { processQr(uri.trim()); return; }
    try {
      const adapter = parseAuthenticatorText({ text: uri, filename: "", sourceType: "authenticator", format: "otpauth-uri", options: {} });
      const raw = adapter.raw.map((entry) => entry.targetType === "totp" && !entry.fields.account ? { ...entry, fields: { ...entry.fields, issuer: baseIssuer.trim(), account: baseAccount.trim() } } : entry);
      const batch = normalizeImportBatch(raw, "authenticator");
      const accounts = batch.items.flatMap((entry) => entry.item?.type === "totp" && !entry.validationErrors.length ? [entry.item] : []);
      if (!accounts.length) { setError(/otpauth:\/\/hotp/i.test(uri) ? "HOTP chưa được hỗ trợ." : "Không tìm thấy mã xác thực hợp lệ."); return; }
      setBatchParts(null);
      accept({ accounts, skipped: batch.items.length - accounts.length });
    } catch { if (valid()) setError(/otpauth:\/\/hotp/i.test(uri) ? "HOTP chưa được hỗ trợ." : "Dữ liệu nhập không hợp lệ hoặc chứa định dạng chưa hỗ trợ."); }
  }
  async function save() {
    if (busy || reading || !valid()) return;
    const now = Date.now();
    const accounts: TotpItem[] = prepared.flatMap((entry, index) => selected.has(index) && entry.status === "new" ? [{ ...entry.account, id: crypto.randomUUID(), type: "totp", category: "", favorite: false, createdAt: now, updatedAt: now }] : []);
    if (!accounts.length) return;
    setError("");
    try { if (!await onSave(accounts, projectIds) && valid()) setError("Không thể lưu tài khoản. Hãy mở khóa lại Vault."); }
    catch { if (valid()) setError("Không thể nhập tài khoản. Kiểm tra giới hạn và kết nối Vault."); }
  }
  const projects = context?.vault.data?.version === 3 ? context.vault.data.projects : [];
  const batchComplete = !result?.batch || Boolean(batchParts && Object.keys(batchParts.parts).length === batchParts.size);
  const title = result ? "Xem trước tài khoản" : mode === "scan" ? "Quét mã QR" : mode === "backup" ? "Nhập backup mã hóa" : mode === "text" ? "Nhập mã xác thực" : "Nhập từ ứng dụng khác";
  return <PrivateSheet title={title} className="auth-sheet auth-import-sheet" onClose={onClose}>
    {!result && <>
      {mode === "scan" && <QrCamera onRead={processQr} onClose={closeCamera} />}
      {(mode === "sources" || mode === "scan") && <div className="auth-import-methods">
        {mode === "sources" && <button type="button" className="auth-choice-row" disabled={busy || reading} onClick={() => setMode("scan")}><Camera size={21} /><span><strong>Quét mã QR</strong><small>Google Authenticator và mã TOTP</small></span><ChevronRight size={17} /></button>}
        <label className="auth-choice-row auth-file-choice"><ImageIcon size={21} /><span><strong>Chọn ảnh QR</strong><small>Đọc trực tiếp trên thiết bị</small></span><ChevronRight size={17} /><input type="file" accept="image/*" aria-label="Chọn ảnh QR" disabled={busy || reading} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void readFile(file); }} /></label>
        {mode === "sources" && <><button type="button" className="auth-choice-row" onClick={() => setMode("text")}><ScanLine size={21} /><span><strong>URI hoặc Base32</strong><small>Dán dữ liệu xuất từ ứng dụng xác thực</small></span><ChevronRight size={17} /></button><label className="auth-choice-row auth-file-choice"><FileLock2 size={21} /><span><strong>Backup mã hóa ToolNet</strong><small>Chỉ nhập tài khoản 2FA được chọn</small></span><ChevronRight size={17} /><input type="file" accept=".json,application/json" aria-label="Chọn backup mã hóa" disabled={busy || reading} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void readFile(file, "backup"); }} /></label></>}
        {onManual && <button type="button" className="auth-choice-row" onClick={onManual}><KeyRound size={21} /><span>Nhập khóa thủ công</span><ChevronRight size={17} /></button>}
      </div>}
      {mode === "text" && <div className="auth-import-text"><FormField id="import-uri" label="URI xác thực hoặc khóa Base32" secret multiline value={uri} maxLength={262144} onChange={setUri} />{uri && !uri.includes("://") && <><label htmlFor="auth-base-issuer">Dịch vụ cho khóa Base32</label><input id="auth-base-issuer" value={baseIssuer} maxLength={100} onChange={(event) => setBaseIssuer(event.target.value)} /><label htmlFor="auth-base-account">Tên tài khoản hoặc email</label><input id="auth-base-account" value={baseAccount} maxLength={200} onChange={(event) => setBaseAccount(event.target.value)} /></>}<p className="form-help">Hỗ trợ otpauth URI, Google Authenticator migration và Base32. Mỗi tài khoản một dòng.</p><button type="button" className="primary-button full-width" disabled={!uri.trim() || busy || reading} onClick={() => void readText()}>Xem trước</button></div>}
      {mode === "backup" && <div className="auth-import-text"><p className="form-help">Chỉ nhập mã xác thực. Dùng Khôi phục Backup trong Cài đặt để giữ đầy đủ các quan hệ và dự án.</p><label htmlFor="auth-backup-password">Mật khẩu của backup</label><input id="auth-backup-password" type="password" autoComplete="off" value={backupPassword} onChange={(event) => setBackupPassword(event.target.value)} /><button type="button" className="primary-button full-width" disabled={!backup || !backupPassword || reading || busy} onClick={() => void readText()}>Giải mã và xem trước</button></div>}
    </>}
    {result && <div className="auth-import-preview"><div className="auth-section-label"><h3>{prepared.length} tài khoản được phát hiện</h3></div>
      {result.batch && result.batch.size > 1 && <><p className="form-help">Đã quét {batchParts ? Object.keys(batchParts.parts).length : 0}/{result.batch.size} phần QR. {batchComplete ? "Đã đủ các phần; chọn tài khoản cần lưu." : "Quét tiếp phần còn lại. Vault chưa được thay đổi."}</p>{!batchComplete && <button type="button" className="secondary-button full-width" onClick={() => { setResult(null); setMode("scan"); }}>Quét phần QR tiếp theo</button>}</>}
      <div>{prepared.map((entry, index) => { const provider = authenticatorProvider(entry.account.issuer); return <label className="auth-import-preview-row" key={index}><input type="checkbox" disabled={entry.status !== "new" || busy} checked={entry.status === "new" && selected.has(index)} onChange={(event) => setSelected((previous) => { const next = new Set(previous); if (event.target.checked) next.add(index); else next.delete(index); return next; })} /><ProviderIcon label={provider.label} mark={provider.mark} /><span><strong>{entry.account.issuer}</strong><small>{entry.account.account || "Chưa có tên tài khoản"}</small><small className={entry.status === "conflict" ? "auth-import-conflict" : ""}>{entry.status === "new" ? "Mới" : entry.status === "duplicate" ? "Đã tồn tại · bỏ qua" : "Xung đột khóa hoặc thông số · không ghi đè"}</small></span></label>; })}</div>
      {result.skipped > 0 && <p className="form-help">Bỏ qua {result.skipped} tài khoản không được hỗ trợ.</p>}
      {projects.length > 0 && <details className="auth-project-selection"><summary>Dự án đích{projectIds.length ? ` · ${projects.filter((project) => projectIds.includes(project.id)).map((project) => project.name).join(", ")}` : " · tùy chọn"}</summary>{projects.map((project) => <label className="auth-check-row" key={project.id}><input type="checkbox" checked={projectIds.includes(project.id)} disabled={busy} onChange={(event) => setProjectIds(event.target.checked ? [...projectIds, project.id] : projectIds.filter((id) => id !== project.id))} /><span>{project.name}</span></label>)}</details>}
      <p className="form-help">Chỉ thêm tài khoản đã chọn. Tài khoản trùng và xung đột được giữ nguyên.</p>
      <div className="auth-import-save"><button type="button" className="primary-button full-width" disabled={busy || reading || !selected.size || !batchComplete} onClick={() => void save()}>{busy ? <LoaderCircle size={18} className="spin" /> : <Upload size={18} />}Lưu {selected.size} tài khoản</button></div>
    </div>}
    {reading && <p className="auth-import-reading" role="status"><LoaderCircle size={18} className="spin" />Đang đọc trên thiết bị…</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </PrivateSheet>;
}
