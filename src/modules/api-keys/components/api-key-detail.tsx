"use client";

import { useState } from "react";
import type { ApiKeyItem } from "@/core/vault/schema/types";
import { ItemDetail, DetailField, type ItemDetailActions } from "@/components/vault/item-detail";
import { SecretField } from "@/components/vault/secret-field";
import { CopyButton } from "@/components/vault/copy-button";
import { safeWebUrl } from "@/modules/passwords/utils/password-display";
import { providerSuggestion } from "../utils/providers";
import { authorizationHeader, connectionJson, environmentVariable } from "../utils/api-key-copy";
import { expirationLabel, type ExpirationStatus } from "../utils/api-key-expiration";

export function ApiKeyDetail({ item, status, ...actions }: ItemDetailActions & { item: ApiKeyItem; status: ExpirationStatus }) {
  const [variableName, setVariableName] = useState(providerSuggestion(item.provider).envVar ?? "API_KEY");
  async function copy(value: string) {
    if (!value || !actions.canUse()) return false;
    try { await navigator.clipboard.writeText(value); return actions.canUse(); } catch { return false; }
  }
  const header = authorizationHeader(item);
  return <ItemDetail item={item} {...actions} metadata={<>
    <p>{item.environment} · {item.authorizationType ?? "bearer"}</p>
    {item.issuedAt && <p>Ngày cấp: {item.issuedAt}</p>}{item.expirationDate && <p>{item.expirationDate} · {expirationLabel(status)}</p>}
    <SecretField label="Ghi chú" value={item.notes ?? ""} canUse={actions.canUse} multiline />
    <section className="copy-tools"><h3>Copy tools</h3><label htmlFor="ak-variable-name">Tên biến môi trường</label><input id="ak-variable-name" value={variableName} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(event) => setVariableName(event.target.value)} />
      <span>Copy env var</span><CopyButton label="Environment Variable" onCopy={() => copy(environmentVariable(item, variableName))} />
      {header && <><span>Copy Authorization Header</span><CopyButton label="Authorization Header" onCopy={() => copy(header)} /></>}
      <span>Copy JSON</span><CopyButton label="JSON kết nối" onCopy={() => copy(connectionJson(item))} />
    </section>
  </>}>
    <SecretField label="API Key" value={item.apiKey} canUse={actions.canUse} multiline />
    <SecretField label="Access Token" value={item.accessToken ?? ""} canUse={actions.canUse} multiline />
    <SecretField label="Refresh Token" value={item.refreshToken ?? ""} canUse={actions.canUse} multiline />
    <SecretField label="Client Secret" value={item.clientSecret ?? ""} canUse={actions.canUse} multiline />
    {([ ["clientId", "Client ID"], ["organizationId", "Organization ID"], ["accountId", "Account ID"], ["baseUrl", "Base URL"], ["endpoint", "API Endpoint"], ["scopes", "Scopes"] ] as const).map(([key, label]) => {
      const value = item[key] ?? ""; const url = (key === "baseUrl" || key === "endpoint") && safeWebUrl(value);
      return <DetailField key={key} label={label} value={value} canUse={actions.canUse}>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{value} ↗</a> : undefined}</DetailField>;
    })}
  </ItemDetail>;
}
