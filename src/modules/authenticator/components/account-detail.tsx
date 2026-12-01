"use client";
import { useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import type { TotpItem } from "@/core/vault/schema/types";
import type { ItemDetailActions } from "@/components/vault/item-detail";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ProviderIcon } from "@/components/vault/provider-icon";
import { SecretField } from "@/components/vault/secret-field";
import { authenticatorProvider } from "../utils/presentation";
import { OtpDisplay, type OtpDisplayHandle } from "./otp-display";
import { AccountActions } from "./account-actions";
import { AuthenticatorLinks } from "./authenticator-links";

// Also used by Password Detail, with the same clock/session/copy guards.
export function TotpCredential({ item, canUse }: { item: TotpItem; canUse: () => boolean }) {
  return <OtpDisplay account={item} canUse={canUse} copyLabel />;
}
export function AccountDetail({ item, ...actions }: ItemDetailActions & { item: TotpItem }) {
  const [menu, setMenu] = useState(false);
  const otp = useRef<OtpDisplayHandle>(null);
  const provider = authenticatorProvider(item.issuer);
  useCloseOnBackground(actions.onClose);
  const remove = () => { if (actions.canUse() && window.confirm("Xóa vĩnh viễn tài khoản 2FA khỏi Vault và tất cả dự án? Không thể hoàn tác.") && actions.canUse()) actions.onDelete(); };
  return <PrivateSheet title="Chi tiết mã xác thực" className="auth-sheet auth-detail-sheet" onClose={actions.onClose}>
    <div className="auth-detail-identity"><ProviderIcon label={provider.label} mark={provider.mark} /><div><h2>{item.issuer}</h2><p>{item.account}</p></div><button type="button" className="icon-button" aria-label={`Tùy chọn ${item.issuer}`} onClick={() => { if (actions.canUse()) setMenu(true); }}><MoreHorizontal size={21} /></button></div>
    <OtpDisplay ref={otp} account={item} canUse={actions.canUse} large copyLabel />
    <AuthenticatorLinks itemId={item.id} />
    <details className="auth-advanced"><summary>Thông tin nâng cao</summary><dl className="auth-metadata"><dt>Thuật toán</dt><dd>{item.algorithm}</dd><dt>Số chữ số</dt><dd>{item.digits}</dd><dt>Chu kỳ</dt><dd>{item.period} giây</dd><dt>Danh mục</dt><dd>{item.category || "Chưa phân loại"}</dd><dt>Ngày tạo</dt><dd>{new Date(item.createdAt).toLocaleString("vi-VN")}</dd><dt>Cập nhật</dt><dd>{new Date(item.updatedAt).toLocaleString("vi-VN")}</dd>{Boolean(item.tags?.length) && <><dt>Nhãn</dt><dd>{item.tags?.join(", ")}</dd></>}</dl><SecretField label="Khóa thiết lập" value={item.secret} canUse={actions.canUse} /></details>
    {menu && <AccountActions account={item} {...actions} onClose={() => setMenu(false)} onDetail={() => {}} onDelete={remove} onCopy={() => otp.current?.copy()} />}
  </PrivateSheet>;
}
