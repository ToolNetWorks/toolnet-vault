import {
  encodeText,
  toBase64,
} from "@/core/crypto/encoding";

import type {
  ApiKeyItem,
} from "@/core/vault/schema/types";

import {
  providerSuggestion,
} from "./providers";

function authorizationType(
  item: ApiKeyItem,
): string {
  return item.authorizationType ?? "bearer";
}

export function authorizationHeader(
  item: ApiKeyItem,
): string | null {
  switch (authorizationType(item)) {
    case "basic":
      return `Authorization: Basic ${toBase64(
        encodeText(
          `${item.clientId ?? ""}:${item.clientSecret ?? ""}`,
        ),
      )}`;
    case "header":
      return `X-API-Key: ${item.apiKey}`;
    case "query":
      return `Query parameter: ${encodeURIComponent(
        item.keyName || "api_key",
      )}=${encodeURIComponent(item.apiKey)}`;
    case "none":
      return null;
    default:
      return `Authorization: Bearer ${item.apiKey}`;
  }
}

export function sanitizeEnvName(
  value: string,
): string {
  const candidate = value.trim();
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(candidate)
    ? candidate
    : "API_KEY";
}

export function escapeEnvValue(
  value: string,
): string {
  return `"${value
    .replace(/\\/g, "\\\\")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/"/g, '\\"')
    .replace(/\$/g, "\\$")}"`;
}

export function environmentVariable(
  item: ApiKeyItem,
  variableName: string,
): string {
  const name = sanitizeEnvName(
    variableName ||
      providerSuggestion(item.provider).envVar ||
      "API_KEY",
  );

  return `${name}=${escapeEnvValue(item.apiKey)}`;
}

export function connectionJson(
  item: ApiKeyItem,
): string {
  return JSON.stringify(
    {
      title: item.title,
      provider: item.provider,
      keyName: item.keyName,
      baseUrl: item.baseUrl ?? "",
      endpoint: item.endpoint ?? "",
      environment: item.environment,
      authorizationType:
        item.authorizationType ?? "bearer",
      scopes: item.scopes ?? "",
      project: item.project,
      category: item.category,
      tags: item.tags,
      manuallyManaged:
        item.manuallyManaged ?? false,
    },
    null,
    2,
  );
}
