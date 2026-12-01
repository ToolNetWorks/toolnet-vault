"use client";

import { useState, type FormEvent } from "react";
import { useRelatedProvider } from "@/components/vault/link-context";
import { FormField, FormSection, ItemForm, useItemForm } from "@/components/vault/item-form";
import { ProviderPicker } from "@/components/vault/forms/provider-picker";
import { ProjectField } from "@/components/vault/project-form-context";
import { validateVaultItem } from "@/core/vault/data";
import type { SshAuthMethod, SshArchitecture, SshBillingCycle } from "@/core/vault/schema/types";
import { safeWebUrl } from "@/modules/passwords/utils/password-display";
import { SshKeyImport } from "./ssh-key-import";
import { SSH_ARCHITECTURES, SSH_AUTH_METHODS, SSH_BILLING_CYCLES, authMethodLabel, billingCycleLabel, emptySshInput, type SshItemInput } from "../utils/ssh-display";
import { SSH_OPERATING_SYSTEMS } from "../utils/ssh-operating-systems";
import { SSH_CURRENCIES } from "../utils/ssh-cost";

interface Props { initial?: SshItemInput; projects: string[]; busy: boolean; onClose: () => void; onSave: (input: SshItemInput) => Promise<void> }

export function SshForm({ initial, projects, busy, onClose: dismiss, onSave }: Props) {
  const provider = useRelatedProvider();
  const [form, setForm] = useState<SshItemInput>(initial ?? { ...emptySshInput(), provider });
  const [port, setPort] = useState(String(initial?.port ?? 22));
  const [price, setPrice] = useState(initial?.price === undefined ? "" : String(initial.price));
  const [error, setError] = useState("");
  const onClose = useItemForm([form, port, price], dismiss);
  const set = <K extends keyof SshItemInput>(key: K, value: SshItemInput[K]) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!Number.isInteger(Number(port)) || Number(port) < 1 || Number(port) > 65535) { setError("Cổng SSH phải là số nguyên từ 1 đến 65535."); return; }
    if (form.dashboardUrl && !safeWebUrl(form.dashboardUrl)) { setError("Dashboard URL chỉ hỗ trợ http/https không kèm userinfo."); return; }
    if (price.trim() && (!Number.isFinite(Number(price)) || Number(price) < 0)) { setError("Giá thuê không hợp lệ."); return; }
    const input = { ...form, title: form.title || form.host, serverName: form.serverName || form.title || form.host, port: Number(port), price: price.trim() ? Number(price) : undefined, tags: form.tags.map((tag) => tag.trim()).filter(Boolean) };
    try { validateVaultItem({ ...input, id: "draft", createdAt: 0, updatedAt: 0 }); await onSave(input); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu VPS."); }
  }
  const keyAuth = form.authMethod === "ssh_key" || form.authMethod === "both";
  return <ItemForm title={initial ? "Chỉnh sửa VPS" : "Thêm VPS"} busy={busy} onClose={onClose} onSubmit={submit} error={error} saveLabel="Lưu VPS"
    main={<><FormField id="ssh-title" label="Tên hiển thị (tùy chọn)" value={form.title} onChange={(value) => set("title", value)} maxLength={200} /><FormField id="ssh-host" label="Host hoặc IP" value={form.host} onChange={(value) => set("host", value)} required maxLength={2048} /></>}
    credential={<>
      <FormField id="ssh-username" label="Username" value={form.username} onChange={(value) => set("username", value)} required maxLength={200} />
      <FormField id="ssh-port" label="SSH Port" type="number" value={port} onChange={setPort} />
      <label htmlFor="ssh-auth-method">Phương thức xác thực</label><select id="ssh-auth-method" value={form.authMethod ?? "password"} onChange={(event) => set("authMethod", event.target.value as SshAuthMethod)}>{SSH_AUTH_METHODS.map((value) => <option key={value} value={value}>{authMethodLabel(value)}</option>)}</select>
      {form.authMethod !== "ssh_key" && <FormField id="ssh-password" label="Password" value={form.password} onChange={(value) => set("password", value)} secret multiline />}
      {keyAuth && <><FormField id="ssh-private-key" label="SSH Private Key" value={form.privateKey} onChange={(value) => set("privateKey", value)} secret multiline maxLength={100000} /><SshKeyImport kind="private" id="ssh-private-key-import" value={form.privateKey} busy={busy} onValueChange={(value) => set("privateKey", value)} /><FormField id="ssh-passphrase" label="Passphrase (tùy chọn)" value={form.passphrase} onChange={(value) => set("passphrase", value)} secret multiline /></>}
    </>}
    projects={<ProjectField id="ssh-project" value={form.project} options={projects} disabled={busy} onChange={(value) => set("project", value)} />}
    advanced={<>
      <FormSection title="Thông tin máy chủ" collapsed>
      <FormField id="ssh-server-name" label="Tên VPS (tùy chọn)" value={form.serverName} onChange={(value) => set("serverName", value)} maxLength={200} />
      <ProviderPicker id="ssh-provider" label="Provider" value={form.provider} onChange={(value) => set("provider", value)} />
      {([ ["region", "Region", "ssh-region"], ["hostname", "Hostname", "ssh-hostname"], ["ipv4", "IPv4", "ssh-ipv4"], ["ipv6", "IPv6", "ssh-ipv6"], ["operatingSystem", "Operating System", "ssh-os"], ["osVersion", "OS Version", "ssh-os-version"], ["cpu", "CPU / vCPU", "ssh-cpu"], ["ram", "RAM", "ssh-ram"], ["storage", "SSD / NVMe", "ssh-storage"], ["bandwidth", "Bandwidth", "ssh-bandwidth"], ["trafficLimit", "Traffic Limit", "ssh-traffic"], ["instanceType", "Instance Type", "ssh-instance-type"], ["serverId", "Server ID", "ssh-server-id"], ["datacenter", "Datacenter", "ssh-datacenter"], ["serverStatus", "Trạng thái máy chủ (tự khai báo)", "ssh-server-status"], ["dashboardUrl", "Dashboard URL", "ssh-dashboard"] ] as const).map(([key, label, id]) => <FormField key={key} id={id} label={label} value={form[key] ?? ""} onChange={(value) => set(key, value)} type={key === "dashboardUrl" ? "url" : "text"} list={key === "operatingSystem" ? "ssh-os-form-options" : undefined} />)}
      <datalist id="ssh-os-form-options">{SSH_OPERATING_SYSTEMS.map((value) => <option key={value} value={value} />)}</datalist>
      <label htmlFor="ssh-architecture">Architecture</label><select id="ssh-architecture" value={form.architecture ?? "x86_64"} onChange={(event) => set("architecture", event.target.value as SshArchitecture)}>{SSH_ARCHITECTURES.map((value) => <option key={value}>{value}</option>)}</select>
      </FormSection>
      <FormSection title="SSH nâng cao" collapsed>
      {form.authMethod === "ssh_key" && form.password && <FormField id="ssh-password" label="Password đã lưu" value={form.password} onChange={(value) => set("password", value)} secret multiline />}
      {!keyAuth && <><FormField id="ssh-private-key" label="SSH Private Key" value={form.privateKey} onChange={(value) => set("privateKey", value)} secret multiline maxLength={100000} /><SshKeyImport kind="private" id="ssh-private-key-import" value={form.privateKey} busy={busy} onValueChange={(value) => set("privateKey", value)} /><FormField id="ssh-passphrase" label="Passphrase" value={form.passphrase} onChange={(value) => set("passphrase", value)} secret multiline /></>}
      <FormField id="ssh-public-key" label="SSH Public Key" value={form.publicKey} onChange={(value) => set("publicKey", value)} multiline maxLength={100000} /><SshKeyImport kind="public" id="ssh-public-key-import" value={form.publicKey} busy={busy} onValueChange={(value) => set("publicKey", value)} />
      <FormField id="ssh-key-label" label="Key Label" value={form.keyLabel ?? ""} onChange={(value) => set("keyLabel", value)} /><FormField id="ssh-known-host" label="Host Fingerprint" value={form.knownHostFingerprint ?? ""} onChange={(value) => set("knownHostFingerprint", value)} />
      </FormSection>
      <FormSection title="Thanh toán & gia hạn" collapsed>
      {([ ["registeredAt", "Ngày đăng ký", "ssh-registered"], ["expiresAt", "Ngày hết hạn", "ssh-expires"], ["nextRenewalAt", "Ngày gia hạn tiếp theo", "ssh-next-renewal"] ] as const).map(([key, label, id]) => <FormField key={key} id={id} label={label} value={form[key] ?? ""} onChange={(value) => set(key, value)} type="date" />)}
      <FormField id="ssh-price" label="Giá thuê" type="number" step="any" value={price} onChange={setPrice} />
      <FormField id="ssh-currency" label="Đơn vị tiền tệ" value={form.currency ?? ""} onChange={(value) => set("currency", value.toUpperCase())} list="ssh-currency-options" /><datalist id="ssh-currency-options">{SSH_CURRENCIES.map((value) => <option key={value} value={value} />)}</datalist>
      <label htmlFor="ssh-billing-cycle">Chu kỳ thanh toán</label><select id="ssh-billing-cycle" value={form.billingCycle ?? "monthly"} onChange={(event) => set("billingCycle", event.target.value as SshBillingCycle)}>{SSH_BILLING_CYCLES.map((value) => <option key={value} value={value}>{billingCycleLabel(value)}</option>)}</select>
      <label className="password-check"><input id="ssh-auto-renew" type="checkbox" checked={form.autoRenew ?? false} onChange={(event) => set("autoRenew", event.target.checked)} />Auto-renew</label>
      <FormField id="ssh-billing-notes" label="Billing Notes" value={form.billingNotes ?? ""} onChange={(value) => set("billingNotes", value)} multiline />
      </FormSection>
      <FormField id="ssh-category" label="Danh mục" value={form.category} onChange={(value) => set("category", value)} maxLength={200} /><FormField id="ssh-tags" label="Tags (phân cách bằng dấu phẩy)" value={form.tags.join(",")} onChange={(value) => set("tags", value.split(","))} maxLength={1200} /><FormField id="ssh-notes" label="Ghi chú bảo mật" value={form.notes} onChange={(value) => set("notes", value)} multiline />
      <label className="password-check"><input id="ssh-favorite" type="checkbox" checked={form.favorite} onChange={(event) => set("favorite", event.target.checked)} />Yêu thích</label>
    </>} />;
}
