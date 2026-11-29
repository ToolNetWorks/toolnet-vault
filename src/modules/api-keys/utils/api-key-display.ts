import type {
  ApiKeyItem,
  ItemEnvironment,
} from "@/core/vault/schema/types";

import {
  formatTimestamp,
} from "@/modules/passwords/utils/password-display";

export type ApiKeyItemInput = Omit<
  ApiKeyItem,
  "id" | "createdAt" | "updatedAt"
>;

export const ENVIRONMENTS: readonly ItemEnvironment[] = [
  "development",
  "testing",
  "staging",
  "production",
  "personal",
  "custom",
];

export function apiKeyTitle(
  item: ApiKeyItem,
): string {
  return item.title || item.keyName || item.provider;
}

export function environmentLabel(
  environment: ItemEnvironment,
): string {
  switch (environment) {
    case "development":
      return "Development";
    case "testing":
      return "Testing";
    case "staging":
      return "Staging";
    case "production":
      return "Production";
    case "personal":
      return "Personal";
    case "custom":
      return "Custom";
  }
}

export function toNewApiKeyInput(
  item: ApiKeyItem,
): ApiKeyItemInput {
  return {
    type: "api_key",
    title: item.title,
    provider: item.provider,
    keyName: item.keyName,
    apiKey: item.apiKey,
    accessToken: item.accessToken,
    refreshToken: item.refreshToken,
    clientId: item.clientId,
    clientSecret: item.clientSecret,
    organizationId: item.organizationId,
    accountId: item.accountId,
    baseUrl: item.baseUrl,
    endpoint: item.endpoint,
    environment: item.environment,
    authorizationType: item.authorizationType,
    scopes: item.scopes,
    issuedAt: item.issuedAt,
    expirationDate: item.expirationDate,
    notes: item.notes,
    manuallyManaged: item.manuallyManaged,
    category: item.category,
    project: item.project,
    tags: [...item.tags],
    favorite: item.favorite,
  };
}

export { formatTimestamp };
