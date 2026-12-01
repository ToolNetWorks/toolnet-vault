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

export function PrivateSheet({ title, onClose, children, error, header, navigation, className = "" }: { title: string; onClose: () => void; children: ReactNode; error?: string; header?: ReactNode; navigation?: ReactNode; className?: string }) {
  const sheet = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement;
    const panel = sheet.current;
    panel?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (!panel || !panel.contains(document.activeElement)) return;
      const dialogs = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].filter((element) => element.getClientRects().length);
      if (dialogs.at(-1) !== panel) return;
      if (document.activeElement?.closest('[role="dialog"]') !== panel) return;
      if (event.key === "Escape") { event.preventDefault(); close.current(); }
      if (event.key !== "Tab") return;
      const focusable = [...panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex="0"]')].filter((element) => element.getClientRects().length);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first) { event.preventDefault(); panel.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === panel)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keyboard);
    return () => {
      document.removeEventListener("keydown", keyboard);
      if (!document.hidden && previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  useEffect(() => {
    if (!className.includes("credential-")) return;
    const overlay = sheet.current?.parentElement;
    const resize = () => {
      const viewport = window.visualViewport;
      overlay?.style.setProperty("--credential-viewport", `${viewport?.height ?? window.innerHeight}px`);
      overlay?.style.setProperty("--credential-top", `${viewport?.offsetTop ?? 0}px`);
    };
    resize();
    window.visualViewport?.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("scroll", resize);
    return () => { window.visualViewport?.removeEventListener("resize", resize); window.visualViewport?.removeEventListener("scroll", resize); };
  }, [className]);
  return <div className="pw-overlay" role="presentation" onMouseDown={(event) => {
    if (event.currentTarget === event.target) onClose();
  }}>
    <section ref={sheet} tabIndex={-1} className={`pw-sheet private-sheet ${className}`} role="dialog" aria-modal="true" aria-label={title}>
      {navigation ?? <div className="editor-heading">{header ?? <h2>{title}</h2>}
        <button type="button" className="icon-button" aria-label="Đóng chi tiết" onClick={onClose}><X size={20} /></button>
      </div>}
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
