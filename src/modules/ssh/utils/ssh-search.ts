import type {
  SshAuthMethod,
  SshItem,
} from "@/core/vault/schema/types";

import {
  renewalStatus,
  type RenewalStatus,
} from "./ssh-renewal";

export type SshSort =
  | "title-asc"
  | "title-desc"
  | "created-desc"
  | "created-asc"
  | "updated-desc"
  | "updated-asc"
  | "renewal-asc"
  | "renewal-desc";

export interface SshFilterState {
  query: string;
  provider: string;
  project: string;
  region: string;
  operatingSystem: string;
  authMethod: "all" | SshAuthMethod;
  renewal: "all" | "expiring" | RenewalStatus;
  favoriteOnly: boolean;
  showHost: boolean;
  sort: SshSort;
}

export const DEFAULT_SSH_FILTERS: SshFilterState = {
  query: "",
  provider: "all",
  project: "all",
  region: "all",
  operatingSystem: "all",
  authMethod: "all",
  renewal: "all",
  favoriteOnly: false,
  showHost: false,
  sort: "title-asc",
};

function words(value: string): string[] {
  return value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function sshSearchableText(
  item: SshItem,
): string {
  return [
    item.serverName,
    item.title,
    item.host,
    item.hostname ?? "",
    item.ipv4 ?? "",
    item.ipv6 ?? "",
    item.username,
    item.provider,
    item.region ?? "",
    item.operatingSystem ?? "",
    item.osVersion ?? "",
    item.datacenter ?? "",
    item.serverId ?? "",
    item.instanceType ?? "",
    item.project,
    item.category,
    item.authMethod ?? "",
    ...(item.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();
}

function matchesRenewal(
  status: RenewalStatus,
  filter: SshFilterState["renewal"],
): boolean {
  if (filter === "all") return true;
  if (filter === "expiring") {
    return (
      status === "expiring-24h" ||
      status === "expiring-7" ||
      status === "expiring-30"
    );
  }
  return status === filter;
}

export function filterSsh(
  items: SshItem[],
  filters: SshFilterState,
  now: number,
): SshItem[] {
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
      filters.region !== "all" &&
      (item.region ?? "") !== filters.region
    ) {
      return false;
    }

    if (
      filters.operatingSystem !== "all" &&
      (item.operatingSystem ?? "") !==
        filters.operatingSystem
    ) {
      return false;
    }

    if (
      filters.authMethod !== "all" &&
      (item.authMethod ?? "password") !==
        filters.authMethod
    ) {
      return false;
    }

    const status = renewalStatus(
      item.nextRenewalAt || item.expiresAt || "",
      now,
    );
    if (!matchesRenewal(status, filters.renewal)) {
      return false;
    }

    if (!terms.length) return true;

    const text = sshSearchableText(item);
    return terms.every((term) =>
      text.includes(term),
    );
  });
}

function renewalValue(
  item: SshItem,
): number {
  const value =
    item.nextRenewalAt || item.expiresAt || "";
  if (!value) return Number.MAX_SAFE_INTEGER;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed)
    ? Number.MAX_SAFE_INTEGER
    : parsed;
}

export function sortSsh(
  items: SshItem[],
  sort: SshSort,
): SshItem[] {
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
    case "renewal-asc":
    case "renewal-desc":
      return result.sort((a, b) => {
        const left = renewalValue(a);
        const right = renewalValue(b);
        if (left === right) return 0;
        if (left === Number.MAX_SAFE_INTEGER) {
          return 1;
        }
        if (right === Number.MAX_SAFE_INTEGER) {
          return -1;
        }
        return sort === "renewal-asc"
          ? left - right
          : right - left;
      });
  }
}

function facet(
  items: SshItem[],
  select: (item: SshItem) => string,
): string[] {
  return Array.from(
    new Set(
      items
        .map((item) => select(item).trim())
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "vi"));
}

export function sshProviders(
  items: SshItem[],
): string[] {
  return facet(items, (item) => item.provider);
}

export function sshProjects(
  items: SshItem[],
): string[] {
  return facet(items, (item) => item.project);
}

export function sshRegions(
  items: SshItem[],
): string[] {
  return facet(items, (item) => item.region ?? "");
}

export function sshOperatingSystems(
  items: SshItem[],
): string[] {
  return facet(
    items,
    (item) => item.operatingSystem ?? "",
  );
}
