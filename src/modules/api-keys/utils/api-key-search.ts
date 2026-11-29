import type {
  ApiKeyItem,
  ItemEnvironment,
} from "@/core/vault/schema/types";

import {
  expirationStatus,
} from "./api-key-expiration";

export type ApiKeySort =
  | "title-asc"
  | "title-desc"
  | "created-desc"
  | "created-asc"
  | "updated-desc"
  | "updated-asc"
  | "expiration-asc"
  | "expiration-desc";

export interface ApiKeyFilterState {
  query: string;
  provider: string;
  project: string;
  environment: "all" | ItemEnvironment;
  favoriteOnly: boolean;
  expiration: "all" | "expiring" | "expired";
  sort: ApiKeySort;
}

export const DEFAULT_API_KEY_FILTERS: ApiKeyFilterState = {
  query: "",
  provider: "all",
  project: "all",
  environment: "all",
  favoriteOnly: false,
  expiration: "all",
  sort: "title-asc",
};

function words(value: string): string[] {
  return value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function searchableText(
  item: ApiKeyItem,
): string {
  return [
    item.title,
    item.provider,
    item.keyName,
    item.project,
    item.category,
    item.environment,
    ...item.tags,
  ]
    .join(" ")
    .toLowerCase();
}

export function filterApiKeys(
  items: ApiKeyItem[],
  filters: ApiKeyFilterState,
  now: number,
): ApiKeyItem[] {
  const terms = words(filters.query);

  return items.filter((item) => {
    if (
      filters.favoriteOnly &&
      !item.favorite
    ) {
      return false;
    }

    if (
      filters.provider !== "all" &&
      item.provider !== filters.provider
    ) {
      return false;
    }

    if (
      filters.project !== "all" &&
      item.project !== filters.project
    ) {
      return false;
    }

    if (
      filters.environment !== "all" &&
      item.environment !== filters.environment
    ) {
      return false;
    }

    const status = expirationStatus(
      item.expirationDate,
      now,
    );

    if (
      filters.expiration === "expired" &&
      status !== "expired"
    ) {
      return false;
    }

    if (
      filters.expiration === "expiring" &&
      !(
        status === "expiring-24h" ||
        status === "expiring-7" ||
        status === "expiring-30"
      )
    ) {
      return false;
    }

    if (!terms.length) return true;

    const text = searchableText(item);

    return terms.every((term) =>
      text.includes(term),
    );
  });
}

function expirationValue(
  item: ApiKeyItem,
): number {
  if (!item.expirationDate) {
    return Number.MAX_SAFE_INTEGER;
  }
  const parsed = Date.parse(item.expirationDate);
  return Number.isNaN(parsed)
    ? Number.MAX_SAFE_INTEGER
    : parsed;
}

export function sortApiKeys(
  items: ApiKeyItem[],
  sort: ApiKeySort,
): ApiKeyItem[] {
  const result = [...items];

  switch (sort) {
    case "title-asc":
      return result.sort((a, b) =>
        a.title.localeCompare(b.title, "vi"),
      );
    case "title-desc":
      return result.sort((a, b) =>
        b.title.localeCompare(a.title, "vi"),
      );
    case "created-desc":
      return result.sort(
        (a, b) => b.createdAt - a.createdAt,
      );
    case "created-asc":
      return result.sort(
        (a, b) => a.createdAt - b.createdAt,
      );
    case "updated-desc":
      return result.sort(
        (a, b) => b.updatedAt - a.updatedAt,
      );
    case "updated-asc":
      return result.sort(
        (a, b) => a.updatedAt - b.updatedAt,
      );
    case "expiration-asc":
    case "expiration-desc":
      return result.sort((a, b) => {
        const left = expirationValue(a);
        const right = expirationValue(b);

        if (left === right) return 0;
        if (left === Number.MAX_SAFE_INTEGER) return 1;
        if (right === Number.MAX_SAFE_INTEGER) return -1;

        return sort === "expiration-asc"
          ? left - right
          : right - left;
      });
  }
}

export function apiKeyProviders(
  items: ApiKeyItem[],
): string[] {
  return Array.from(
    new Set(
      items
        .map((item) => item.provider.trim())
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "vi"));
}

export function apiKeyProjects(
  items: ApiKeyItem[],
): string[] {
  return Array.from(
    new Set(
      items
        .map((item) => item.project.trim())
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "vi"));
}

export function apiKeyEnvironments(
  items: ApiKeyItem[],
): ItemEnvironment[] {
  return Array.from(
    new Set(items.map((item) => item.environment)),
  ).sort();
}
