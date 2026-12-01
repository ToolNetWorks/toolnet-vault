"use client";
import { memo, useRef, useState } from "react";
import { MoreHorizontal, Star } from "lucide-react";
import { ProviderIcon } from "@/components/vault/provider-icon";
import type { AuthenticatorAccount } from "../types";
import { authenticatorProvider } from "../utils/presentation";
import { OtpDisplay, type OtpDisplayHandle } from "./otp-display";
import { AccountActions } from "./account-actions";

export const AccountRow = memo(function AccountRow({ account, busy, canUse, onEdit, onDelete, onFavorite, onDetail, projectId }: {
  account: AuthenticatorAccount; busy: boolean; canUse: () => boolean;
  onEdit: () => void; onDelete: () => void; onFavorite: (updatedAt: number) => void; onDetail?: () => void; projectId?: string;
}) {
  const [menu, setMenu] = useState(false);
  const otp = useRef<OtpDisplayHandle>(null);
  const provider = authenticatorProvider(account.issuer);
  return <article className="otp-row auth-account-row">
    <ProviderIcon label={provider.label} mark={provider.mark} />
    <div className="auth-account-content">
      <button type="button" className="auth-account-title" onClick={() => { if (canUse()) onDetail?.(); }} aria-label={`Xem chi tiết ${account.issuer}`}><strong>{account.issuer}</strong>{account.favorite && <Star size={12} fill="currentColor" aria-label="Yêu thích" />}</button>
      <span className="otp-account" title={account.account}>{account.account}</span>
      <OtpDisplay ref={otp} account={account} canUse={canUse} />
    </div>
    <button type="button" className="icon-button auth-account-menu" aria-label={`Tùy chọn ${account.issuer}`} aria-haspopup="dialog" onClick={() => { if (canUse()) setMenu(true); }}><MoreHorizontal size={21} /></button>
    {menu && <AccountActions account={account} busy={busy} canUse={canUse} projectId={projectId} onClose={() => setMenu(false)} onDetail={onDetail ?? onEdit} onEdit={onEdit} onDelete={onDelete} onFavorite={() => onFavorite(Date.now())} onCopy={() => otp.current?.copy()} />}
  </article>;
});
