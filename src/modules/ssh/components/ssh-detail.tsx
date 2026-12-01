"use client";

import { useEffect, useState } from "react";
import type { SshItem } from "@/core/vault/schema/types";
import { ItemDetail, DetailField, type ItemDetailActions } from "@/components/vault/item-detail";
import { SecretField } from "@/components/vault/secret-field";
import { safeWebUrl } from "@/modules/passwords/utils/password-display";
import { trySshCommand } from "../utils/ssh-command";
import { isValidAlias, sshConfigFilename, trySshConfig } from "../utils/ssh-config";
import { formatCost, normalizedMonthly } from "../utils/ssh-cost";
import { authMethodLabel, billingCycleLabel } from "../utils/ssh-display";
import { detectKeyFormat, keyFormatLabel, sshPublicFingerprint } from "../utils/ssh-key-validation";
import { renewalLabel, type RenewalStatus } from "../utils/ssh-renewal";

function aliasSuggestion(item: SshItem): string {
  const base = (item.serverName || item.title || "toolnet-server").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return isValidAlias(base) ? base : "toolnet-server";
}

export function SshDetail({ item, status, ...actions }: ItemDetailActions & { item: SshItem; status: RenewalStatus }) {
  const [alias, setAlias] = useState(() => aliasSuggestion(item));
  const [identityFile, setIdentityFile] = useState(() => `~/.ssh/${aliasSuggestion(item)}`);
  const [aliveText, setAliveText] = useState("");
  const [timeoutText, setTimeoutText] = useState("");
  const [fingerprint, setFingerprint] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    if (item.publicKey) void sshPublicFingerprint(item.publicKey).then((result) => { if (active) setFingerprint(result ?? ""); });
    return () => { active = false; };
  }, [item.publicKey]);
  const commandInput = { host: item.host, port: item.port, username: item.username, identityFile: identityFile || undefined };
  const command = trySshCommand(commandInput);
  const config = trySshConfig({ ...commandInput, alias, serverAliveInterval: aliveText.trim() ? Number(aliveText) : undefined, connectTimeout: timeoutText.trim() ? Number(timeoutText) : undefined });
  const monthly = normalizedMonthly(item);
  const field = (label: string, value?: string) => <DetailField key={label} label={label} value={value ?? ""} canUse={actions.canUse} />;
  const dashboard = safeWebUrl(item.dashboardUrl ?? "");
  function downloadConfig() {
    if (!config || !actions.canUse()) return;
    const url = URL.createObjectURL(new Blob([config], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = sshConfigFilename(alias); anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000); setMessage("Đã tải SSH Config");
  }
  return <ItemDetail item={item} {...actions} metadata={<>
    {field("Tên VPS", item.serverName)}{field("Provider", item.provider)}{field("Region", item.region)}{field("Hostname", item.hostname)}{field("IPv4", item.ipv4)}{field("IPv6", item.ipv6)}{field("Datacenter", item.datacenter)}
    {field("Operating System", [item.operatingSystem, item.osVersion].filter(Boolean).join(" "))}{field("Server ID", item.serverId)}{field("Server Status", item.serverStatus)}
    <DetailField label="Dashboard URL" value={item.dashboardUrl ?? ""} canUse={actions.canUse}>{dashboard ? <a href={dashboard} target="_blank" rel="noopener noreferrer">{item.dashboardUrl} ↗</a> : undefined}</DetailField>
    {field("Authentication", authMethodLabel(item.authMethod))}{field("Key Label", item.keyLabel)}{field("Known Host Fingerprint", item.knownHostFingerprint)}{field("SHA-256 Fingerprint", fingerprint)}{field("Định dạng khóa", item.privateKey || item.publicKey ? keyFormatLabel(detectKeyFormat(item.privateKey || item.publicKey)) : "")}
    {field("CPU / vCPU", item.cpu)}{field("RAM", item.ram)}{field("SSD / NVMe", item.storage)}{field("Bandwidth", item.bandwidth)}{field("Traffic Limit", item.trafficLimit)}{field("Architecture", item.architecture)}{field("Instance Type", item.instanceType)}
    {field("Ngày đăng ký", item.registeredAt)}{field("Ngày hết hạn", item.expiresAt)}{field("Ngày gia hạn tiếp theo", item.nextRenewalAt)}
    {(item.expiresAt || item.nextRenewalAt) && <p>{renewalLabel(status)}</p>}
    {field("Giá thuê", monthly ? formatCost(monthly.amount, monthly.currency) : item.price === undefined ? "" : `${item.price} ${item.currency ?? ""}`)}
    {item.billingCycle && field("Chu kỳ thanh toán", billingCycleLabel(item.billingCycle))}{item.autoRenew !== undefined && field("Auto-renew", item.autoRenew ? "Bật" : "Tắt")}
    <SecretField label="Billing Notes" value={item.billingNotes ?? ""} canUse={actions.canUse} multiline /><SecretField label="Secure Notes" value={item.notes} canUse={actions.canUse} multiline />
    <section className="copy-tools ssh-tools"><h3>SSH Connection Tools</h3>
      <label htmlFor="ssh-config-alias">Host Alias</label><input id="ssh-config-alias" value={alias} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(event) => setAlias(event.target.value)} />
      <label htmlFor="ssh-config-identity">IdentityFile path</label><input id="ssh-config-identity" value={identityFile} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(event) => setIdentityFile(event.target.value)} />
      <label htmlFor="ssh-config-alive">ServerAliveInterval</label><input id="ssh-config-alive" inputMode="numeric" value={aliveText} onChange={(event) => setAliveText(event.target.value)} />
      <label htmlFor="ssh-config-timeout">ConnectTimeout</label><input id="ssh-config-timeout" inputMode="numeric" value={timeoutText} onChange={(event) => setTimeoutText(event.target.value)} />
      {field("SSH Config", config ?? "")}
      <button type="button" className="secondary-button" disabled={!config || actions.busy} onClick={downloadConfig}>Tải SSH Config</button>
      {message && <p role="status">{message}</p>}
    </section>
  </>}>
    {field("Host / IP", item.host)}{field("SSH Port", String(item.port))}{field("Username", item.username)}
     <SecretField label="Password" value={item.password} canUse={actions.canUse} multiline />
    <SecretField label="SSH Private Key" value={item.privateKey} canUse={actions.canUse} multiline />
    <SecretField label="Passphrase" value={item.passphrase} canUse={actions.canUse} multiline />
     {field("Public Key", item.publicKey)}{field("SSH Command", command ?? "")}
  </ItemDetail>;
}
