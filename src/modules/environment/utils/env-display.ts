import type {
  EnvironmentItem,
  ItemEnvironment,
} from "@/core/vault/schema/types";

import {
  formatTimestamp,
} from "@/modules/passwords/utils/password-display";

export type EnvironmentItemInput = Omit<
  EnvironmentItem,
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

export function environmentTitle(
  item: EnvironmentItem,
): string {
  return (
    item.title ||
    item.projectName ||
    item.filename ||
    "File ENV"
  );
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

export function emptyEnvironmentInput(): EnvironmentItemInput {
  return {
    type: "environment",
    title: "",
    projectName: "",
    serviceName: "",
    environment: "development",
    filename: ".env",
    relativePath: "",
    rawContent: "",
    notes: "",
    category: "",
    project: "",
    tags: [],
    favorite: false,
  };
}

export function toNewEnvironmentInput(
  item: EnvironmentItem,
): EnvironmentItemInput {
  return {
    type: "environment",
    title: item.title,
    projectName: item.projectName,
    serviceName: item.serviceName,
    environment: item.environment,
    filename: item.filename,
    relativePath: item.relativePath,
    rawContent: item.rawContent,
    notes: item.notes,
    category: item.category,
    project: item.project,
    tags: [...item.tags],
    favorite: item.favorite,
  };
}

export { formatTimestamp };
