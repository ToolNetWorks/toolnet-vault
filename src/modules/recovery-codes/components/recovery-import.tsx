"use client";

import { useEffect, useRef, useState } from "react";
import { parseRecoveryLines, readRecoveryFile, type RecoveryImportLine } from "../utils/recovery-parser";
import { validateRecoveryCodes } from "../utils/recovery-validation";

export function RecoveryImport({ canUse, busy, onApply, onCancel, replacementCount }: { canUse: () => boolean; busy: boolean; onApply: (codes: string[]) => void; onCancel?: () => void; replacementCount?: number }) {
  const [text, setText] = useState("");
  const [lines, setLines] = useState<RecoveryImportLine[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const alive = useRef(true);
  const generation = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; generation.current += 1; };
  }, []);

  function preview(next: RecoveryImportLine[]) {
    if (!canUse()) return;
    setLines(next);
    setSelected(new Set(next.filter((line) => line.candidate && !line.duplicate).map((line) => line.id)));
    setText("");
    setError("");
  }

  async function fileImport(file: File) {
    if (!canUse()) return;
    const token = ++generation.current;
    setReading(true);
    setError("");
    try {
      const next = await readRecoveryFile(file, () => alive.current && token === generation.current && canUse());
      if (!next || !alive.current || token !== generation.current || !canUse()) return;
      preview(next);
    } catch (cause) {
      if (alive.current && token === generation.current && canUse()) setError(cause instanceof Error ? cause.message : "Không thể đọc file.");
    } finally { if (alive.current && token === generation.current) setReading(false); }
  }

  const chosen = lines.filter((line) => selected.has(line.id));
  function apply() {
    if (busy || !canUse()) return;
    try {
      const codes = chosen.map((line) => line.text);
      validateRecoveryCodes(codes);
      const message = replacementCount === undefined
        ? `Thêm ${codes.length} mã đã chọn? Nội dung mỗi dòng sẽ được giữ nguyên.`
        : `Bạn xác nhận đã tạo bộ mã mới tại nhà cung cấp? Thay ${replacementCount} mã cũ bằng ${codes.length} mã mới. Bộ cũ có thể đã bị nhà cung cấp vô hiệu hóa; Vault không xác minh trạng thái đó.`;
      if (!window.confirm(message) || !canUse()) return;
      onApply(codes);
      setLines([]); setSelected(new Set()); setText("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể nhập mã."); }
  }
  function cancel() {
    generation.current += 1;
    setText(""); setLines([]); setSelected(new Set()); setError(""); setReading(false);
    onCancel?.();
  }
  return <section className="recovery-import">
    <h3>{replacementCount === undefined ? "Nhập nhiều mã" : "Thay thế bộ mã"}</h3>
    <p className="form-help">Mỗi dòng một mã. Gợi ý nhận diện không xác minh mã hợp lệ; chọn đúng các dòng là mã, bỏ heading/hướng dẫn. Không thay đổi ký tự bên trong mã.</p>
    <label htmlFor="recovery-bulk">Bulk Paste</label><textarea id="recovery-bulk" rows={4} value={text} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => { if (canUse()) setText(e.target.value); }} />
    <div className="detail-actions"><button type="button" className="secondary-button" disabled={busy || reading} onClick={() => {
      if (!canUse()) return;
      try { preview(parseRecoveryLines(text)); } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể phân tích."); }
    }}>Xem trước mã</button>
    <label className="secondary-button">Nhập file .txt<input aria-label="Nhập file Recovery Codes" type="file" accept=".txt,text/plain" disabled={busy || reading} onChange={(e) => {
      const file = e.target.files?.[0]; e.target.value = "";
      if (file) void fileImport(file);
    }} /></label></div>
    {reading && <p role="status">Đang đọc file trên thiết bị…</p>}
    {lines.length > 0 && <div className="recovery-import-preview"><p role="status">{lines.filter((line) => line.candidate).length} dòng gợi ý nhận diện · {chosen.length} mã đã chọn / {lines.length} dòng · {lines.filter((line) => line.duplicate).length} dòng trùng</p>
      {replacementCount !== undefined && <p>Bộ cũ: {replacementCount} mã · Bộ mới: {chosen.length} mã</p>}
      {lines.map((line, index) => <label className="recovery-import-line" key={line.id}><input type="checkbox" aria-label={`Chọn dòng ${index + 1}`} checked={selected.has(line.id)} onChange={(e) => {
        const next = new Set(selected); if (e.target.checked) next.add(line.id); else next.delete(line.id); setSelected(next);
      }} /><code>{line.text}</code><small>{line.duplicate ? "Trùng" : line.candidate ? "Gợi ý" : "Cần chọn thủ công"}</small></label>)}
      <button type="button" className="primary-button" disabled={busy || !chosen.length} onClick={apply}>{replacementCount === undefined ? "Xác nhận nhập mã" : "Xác nhận thay bộ mã"}</button>
    </div>}
    <button type="button" className="secondary-button" onClick={cancel}>Hủy nhập mã</button>
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
