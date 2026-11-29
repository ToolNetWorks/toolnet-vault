"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

// Close sensitive views even when the user has disabled locking on app switch.
export function useCloseOnBackground(onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const hide = () => { if (document.hidden) close.current(); };
    const leave = () => close.current();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
    };
  }, []);
}

export function PrivateSheet({ title, onClose, children, error }: { title: string; onClose: () => void; children: ReactNode; error?: string }) {
  return <div className="pw-overlay" role="presentation" onMouseDown={(event) => {
    if (event.currentTarget === event.target) onClose();
  }}>
    <section className="pw-sheet private-sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div className="editor-heading"><h2>{title}</h2>
        <button type="button" className="icon-button" aria-label="Đóng chi tiết" onClick={onClose}><X size={20} /></button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {children}
    </section>
  </div>;
}

export function DeleteConfirmation({ busy, canUse, onDelete }: { busy: boolean; canUse: () => boolean; onDelete: () => void }) {
  return <button type="button" className="danger-button" disabled={busy} onClick={() => {
    if (!canUse() || !window.confirm("Xóa mục này khỏi Vault? Thao tác này không thể hoàn tác.") || !canUse()) return;
    onDelete();
  }}>Xóa</button>;
}

export function DetailMetadata({ item }: { item: { category: string; project: string; tags: string[]; createdAt: number; updatedAt: number } }) {
  return <dl className="private-metadata">
    <dt>Danh mục</dt><dd>{item.category || "—"}</dd>
    <dt>Project</dt><dd>{item.project || "—"}</dd>
    <dt>Tags</dt><dd>{item.tags.join(", ") || "—"}</dd>
    <dt>Ngày tạo</dt><dd>{new Date(item.createdAt).toLocaleString("vi-VN")}</dd>
    <dt>Cập nhật</dt><dd>{new Date(item.updatedAt).toLocaleString("vi-VN")}</dd>
  </dl>;
}
