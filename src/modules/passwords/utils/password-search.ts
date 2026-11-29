import type {
  PasswordItem,
} from "@/core/vault/schema/types";

export type PasswordSort =
  | "title-asc"
  | "title-desc"
  | "created-desc"
  | "created-asc"
  | "updated-desc"
  | "updated-asc";

export interface PasswordFilterState {
  query: string;
  category: string;
  project: string;
  favoriteOnly: boolean;
  totp: "all" | "linked" | "unlinked";
  sort: PasswordSort;
}

export const DEFAULT_PASSWORD_FILTERS: PasswordFilterState = {
  query: "",
  category: "all",
  project: "all",
  favoriteOnly: false,
  totp: "all",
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
  item: PasswordItem,
): string {
  return [
    item.title,
    item.serviceName,
    item.username,
    item.email,
    item.websiteUrl,
    item.category,
    item.project,
    ...item.tags,
  ]
    .join(" ")
    .toLowerCase();
}

export function filterPasswords(
  items: PasswordItem[],
  filters: PasswordFilterState,
): PasswordItem[] {
  const terms = words(filters.query);

  return items.filter((item) => {
    if (
      filters.favoriteOnly &&
      !item.favorite
    ) {
      return false;
    }

    if (
      filters.category !== "all" &&
      item.category !== filters.category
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
      filters.totp === "linked" &&
      !item.totpId
    ) {
      return false;
    }

    if (
      filters.totp === "unlinked" &&
      Boolean(item.totpId)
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

export function sortPasswords(
  items: PasswordItem[],
  sort: PasswordSort,
): PasswordItem[] {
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
  }
}

export function passwordCategories(
  items: PasswordItem[],
): string[] {
  return Array.from(
    new Set(
      items
        .map((item) => item.category.trim())
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "vi"));
}

export function passwordProjects(
  items: PasswordItem[],
): string[] {
  return Array.from(
    new Set(
      items
        .map((item) => item.project.trim())
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "vi"));
}
