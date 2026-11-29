"use client";

import { SecretField } from "@/components/vault/secret-field";
import type { IdentifiedRecoveryCode } from "../utils/recovery-validation";

export function RecoveryCodeRow({ entry, number, busy, canUse, onUsed }: { entry: IdentifiedRecoveryCode; number: number; busy: boolean; canUse: () => boolean; onUsed: () => void }) {
  return <article className="recovery-code-row">
    <SecretField label={`Mã ${number}`} value={entry.code} canUse={canUse}
      confirmCopy={() => window.confirm("Sao chép Recovery Code plaintext vào clipboard? Sao chép không đồng nghĩa mã đã được sử dụng.")} />
    <div className="recovery-code-status"><span>{entry.used ? "Đã sử dụng" : "Chưa sử dụng"}</span>{entry.usedAt !== undefined && <small>{new Date(entry.usedAt).toLocaleString("vi-VN")}</small>}
      <button className="secondary-button" disabled={busy} onClick={() => { if (canUse()) onUsed(); }}>{entry.used ? "Đánh dấu chưa sử dụng" : "Đánh dấu đã sử dụng"}</button>
    </div>
  </article>;
}
