"use client";

import { useState, type FormEvent } from "react";
import { useRelatedProvider } from "@/components/vault/link-context";
import { FormField, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProjectField } from "@/components/vault/project-form-context";
import { validateAccount } from "@/core/vault/data";
import type { AuthenticatorAccount, TotpAlgorithm } from "../types";

interface Props { initial?: AuthenticatorAccount; busy: boolean; onClose: () => void; onSave: (account: AuthenticatorAccount) => Promise<void> }

export function AccountForm({ initial, busy, onClose: dismiss, onSave }: Props) {
  const provider = useRelatedProvider();
  const [issuer, setIssuer] = useState(initial?.issuer ?? provider);
  const [account, setAccount] = useState(initial?.account ?? "");
  const [secret, setSecret] = useState(initial?.secret ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [algorithm, setAlgorithm] = useState<TotpAlgorithm>(initial?.algorithm ?? "SHA-1");
  const [digits, setDigits] = useState<6 | 8>(initial?.digits ?? 6);
  const [period, setPeriod] = useState(initial?.period ?? 30);
  const [error, setError] = useState("");
  const onClose = useItemForm([issuer, account, secret, category, algorithm, digits, period], dismiss);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    try {
      const now = Date.now();
      const item: AuthenticatorAccount = { id: initial?.id ?? crypto.randomUUID(), type: "totp", issuer: issuer.trim(), account: account.trim(), secret: secret.toUpperCase().replace(/\s+/g, "").replace(/=+$/, ""), category: category.trim(), algorithm, digits, period, favorite: initial?.favorite ?? false, createdAt: initial?.createdAt ?? now, updatedAt: now };
      validateAccount(item); await onSave(item);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu tài khoản."); }
  }
  return <ItemForm title={initial ? "Chỉnh sửa tài khoản" : "Thêm tài khoản"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu tài khoản"
    main={<><FormField id="issuer" label="Tên dịch vụ" value={issuer} onChange={setIssuer} required maxLength={100} /><FormField id="account" label="Tài khoản" value={account} onChange={setAccount} required maxLength={200} /></>}
    credential={<FormField id="secret" label="Secret Key" value={secret} onChange={setSecret} secret required maxLength={1024} />}
    projects={<ProjectField id="totp-project" value="" onChange={() => {}} />}
    advanced={<>
      <FormField id="category" label="Danh mục" value={category} onChange={setCategory} maxLength={100} />
      <label htmlFor="algorithm">Thuật toán</label><select id="algorithm" value={algorithm} onChange={(event) => setAlgorithm(event.target.value as TotpAlgorithm)}>{["SHA-1", "SHA-256", "SHA-512"].map((value) => <option key={value}>{value}</option>)}</select>
      <label htmlFor="digits">Số chữ số</label><select id="digits" value={digits} onChange={(event) => setDigits(event.target.value === "8" ? 8 : 6)}><option value="6">6 chữ số</option><option value="8">8 chữ số</option></select>
      <label htmlFor="period">Chu kỳ (giây)</label><input id="period" type="number" min={1} max={300} value={period} onChange={(event) => setPeriod(Number(event.target.value))} />
    </>} />;
}
