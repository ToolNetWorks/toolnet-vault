"use client";

import type { PasswordItem, TotpItem, RecoveryCodesItem } from "@/core/vault/schema/types";
import { ItemDetail, DetailField, type ItemDetailActions } from "@/components/vault/item-detail";
import { SecretField } from "@/components/vault/secret-field";
import { TotpCredential } from "@/modules/authenticator/components/account-detail";
import { safeWebUrl } from "../utils/password-display";

interface Props extends ItemDetailActions {
  item: PasswordItem; totpAccount?: TotpItem; onOpenAuthenticator: (id?: string) => void;
  linkedRecovery?: RecoveryCodesItem[]; onOpenRecovery?: (id: string) => void;
}

export function PasswordDetail({ item, totpAccount, onOpenAuthenticator, linkedRecovery = [], onOpenRecovery, ...actions }: Props) {
  const website = safeWebUrl(item.websiteUrl);
  return <ItemDetail item={item} {...actions} metadata={item.notes && <SecretField label="Ghi chú" value={item.notes} canUse={actions.canUse} multiline />}>
    <DetailField label="Username" value={item.username} canUse={actions.canUse} />
    <DetailField label="Email" value={item.email} canUse={actions.canUse} />
    <SecretField label="Mật khẩu" value={item.password} canUse={actions.canUse} multiline />
    <DetailField label="Website" value={item.websiteUrl} canUse={actions.canUse}>{website && <a href={website} target="_blank" rel="noopener noreferrer">{item.websiteUrl} ↗</a>}</DetailField>
    {totpAccount && <><h3>Mã 2FA liên kết</h3><TotpCredential item={totpAccount} canUse={actions.canUse} /><button type="button" className="secondary-button" onClick={() => { if (actions.canUse()) onOpenAuthenticator(totpAccount.id); }}>Mở Authenticator</button></>}
    {item.totpId && !totpAccount && <p role="status">Liên kết 2FA không còn tồn tại.</p>}
    {onOpenRecovery && linkedRecovery.length > 0 && <section><h3>Recovery Codes liên kết</h3>{linkedRecovery.map((recovery) => <button type="button" className="secondary-button" key={recovery.id} onClick={() => { if (actions.canUse()) onOpenRecovery(recovery.id); }}>Mở Recovery Codes: {recovery.title}</button>)}</section>}
  </ItemDetail>;
}
