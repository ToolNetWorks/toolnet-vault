import type {
  EnvironmentItem,
  ItemEnvironment,
} from "@/core/vault/schema/types";

import {
  parseEnv,
} from "./env-parser";

import {
  validateEnv,
} from "./env-validation";

export type EnvironmentSort =
  | "title-asc"
  | "title-desc"
  | "created-desc"
  | "created-asc"
  | "updated-desc"
  | "updated-asc"
  | "variables-desc"
  | "variables-asc";

export interface EnvironmentFilterState {
  query: string;
  project: string;
  service: string;
  environment: "all" | ItemEnvironment;
  favoriteOnly: boolean;
  duplicatesOnly: boolean;
  warningsOnly: boolean;
  sort: EnvironmentSort;
}

export const DEFAULT_ENVIRONMENT_FILTERS: EnvironmentFilterState = {
  query: "",
  project: "all",
  service: "all",
  environment: "all",
  favoriteOnly: false,
  duplicatesOnly: false,
  warningsOnly: false,
  sort: "title-asc",
};

function words(value: string): string[] {
  return value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

function variableCount(item: EnvironmentItem): number {
  return parseEnv(item.rawContent).variables.length;
}

export function environmentSearchableText(
  item: EnvironmentItem,
): string {
  const keys = parseEnv(item.rawContent).variables.map(
    (variable) => variable.key,
  );

  return [
    item.title,
    item.projectName,
    item.serviceName ?? "",
    item.filename,
    item.relativePath ?? "",
    item.environment,
    item.project,
    item.category,
    ...item.tags,
    ...keys,
  ]
    .join(" ")
    .toLowerCase();
}

export function filterEnvironment(
  items: EnvironmentItem[],
  filters: EnvironmentFilterState,
): EnvironmentItem[] {
  const terms = words(filters.query);

  return items.filter((item) => {
    if (
      filters.favoriteOnly &&
      !item.favorite
    ) {
      return false;
    }

    if (
      filters.project !== "all" &&
      item.projectName !== filters.project
    ) {
      return false;
    }

    if (
      filters.service !== "all" &&
      (item.serviceName ?? "") !== filters.service
    ) {
      return false;
    }

    if (
      filters.environment !== "all" &&
      item.environment !== filters.environment
    ) {
      return false;
    }

    const validation = validateEnv(
      parseEnv(item.rawContent),
    );

    if (
      filters.duplicatesOnly &&
      validation.duplicates.length === 0
    ) {
      return false;
    }

    if (
      filters.warningsOnly &&
      validation.warnings === 0
    ) {
      return false;
    }

    if (!terms.length) return true;
    const text = environmentSearchableText(item);
    return terms.every((term) =>
      text.includes(term),
    );
  });
}

export function sortEnvironment(
  items: EnvironmentItem[],
  sort: EnvironmentSort,
): EnvironmentItem[] {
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
    case "variables-desc":
      return result.sort(
        (a, b) =>
          variableCount(b) - variableCount(a),
      );
    case "variables-asc":
      return result.sort(
        (a, b) =>
          variableCount(a) - variableCount(b),
      );
  }
}

function facet(
  items: EnvironmentItem[],
  select: (item: EnvironmentItem) => string,
): string[] {
  return Array.from(
    new Set(
      items
        .map((item) => select(item).trim())
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "vi"));
}

export function environmentProjects(
  items: EnvironmentItem[],
): string[] {
  return facet(items, (item) => item.projectName);
}

export function environmentServices(
  items: EnvironmentItem[],
): string[] {
  return facet(
    items,
    (item) => item.serviceName ?? "",
  );
}
