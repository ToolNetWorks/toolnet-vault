"use client";

import { useEffect, useState } from "react";
import type { TotpItem } from "@/core/vault/schema/types";
import { ItemDetail, DetailField, type ItemDetailActions } from "@/components/vault/item-detail";
import { SecretField } from "@/components/vault/secret-field";
import { CopyButton } from "@/components/vault/copy-button";
import { generateTotp } from "../totp";

export function TotpCredential({ item, canUse }: { item: TotpItem; canUse: () => boolean }) {
  const [sample, setSample] = useState<{ code: string; step: number } | null>(null);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    let disposed = false;
    let lastStep = -1;
    const update = async () => {
      if (disposed || document.hidden) return;
      const now = Date.now(); const step = Math.floor(now / 1000 / item.period);
      setRemaining(item.period - Math.floor(now / 1000) % item.period);
      if (step === lastStep) return;
      lastStep = step; setSample(null);
      try {
        const result = await generateTotp(item, now);
        if (!disposed && Math.floor(Date.now() / 1000 / item.period) === step) setSample({ code: result.code, step });
      } catch { if (!disposed) setSample(null); }
    };
    const initial = window.setTimeout(update, 0); const timer = window.setInterval(update, 250);
    return () => { disposed = true; window.clearTimeout(initial); window.clearInterval(timer); };
  }, [item]);
  return <div className="detail-field"><span>Mã OTP</span><div><code>{sample?.code ?? "—"}</code><small>{remaining}s</small><CopyButton label="mã OTP" onCopy={async () => {
    if (!sample || !canUse() || sample.step !== Math.floor(Date.now() / 1000 / item.period)) return false;
    try { await navigator.clipboard.writeText(sample.code); return canUse(); } catch { return false; }
  }} /></div></div>;
}

export function AccountDetail({ item, ...actions }: ItemDetailActions & { item: TotpItem }) {
  return <ItemDetail item={item} {...actions} metadata={<p>{item.algorithm} · {item.digits} chữ số · {item.period}s</p>}>
    <DetailField label="Tài khoản" value={item.account} canUse={actions.canUse} />
    <TotpCredential item={item} canUse={actions.canUse} />
    <SecretField label="Secret Key" value={item.secret} canUse={actions.canUse} />
  </ItemDetail>;
}
