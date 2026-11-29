"use client";

import { ArrowLeft, Plus } from "lucide-react";
import type { PrivateVault } from "./use-private-manager";

export function PrivateListHeading({ title, addLabel, vault, upgrading, onBack, onAdd, onUpgrade }: { title: string; addLabel: string; vault: PrivateVault; upgrading: boolean; onBack: () => void; onAdd: () => void; onUpgrade: () => void }) {
  return <>
    <div className="page-heading"><div><h1>{title}</h1><p>Nội dung và metadata được mã hóa trong Vault.</p></div>
      <div className="heading-actions">
        <button className="secondary-button" aria-label="Quay lại kho lưu trữ" onClick={onBack}><ArrowLeft size={17} /></button>
        <button className="primary-button" disabled={vault.busy || upgrading || vault.schemaVersion === 1} onClick={() => { if (vault.canUse()) onAdd(); }}><Plus size={18} />{addLabel}</button>
      </div>
    </div>
    {vault.schemaVersion === 1 && <div className="password-banner" role="status"><p>Vault đang lưu ở Schema V1. Cần nâng cấp rõ ràng lên V2 trước khi lưu mục mới.</p>
      {vault.v2WriteEnabled ? <button className="secondary-button" disabled={vault.busy || upgrading} onClick={onUpgrade}>{upgrading ? "Đang nâng cấp…" : "Nâng cấp Vault lên V2"}</button> : <p>Ghi Schema V2 chưa được kích hoạt cho bản dựng này.</p>}
    </div>}
    {vault.busy && <p role="status" className="form-help">Đang mã hóa và lưu Vault…</p>}
  </>;
}
