import type {
  VaultDataWithItems,
  VaultItem,
  VaultItemType,
} from "@/core/vault/schema/types";

export type ExportScope =
  | { kind: "all" }
  | { kind: "type"; type: VaultItemType }
  | { kind: "project"; project: string }
  | { kind: "category"; category: string }
  | { kind: "items"; ids: readonly string[] }
  | { kind: "favorites" };

/** All selection and filtering happens in memory inside the unlocked session. */
export function selectExportItems(
  data: VaultDataWithItems | null,
  scope: ExportScope,
): VaultItem[] {
  const items = data?.items ?? [];
  switch (scope.kind) {
    case "all":
      return [...items];
    case "type":
      return items.filter((item) => item.type === scope.type);
    case "project":
      if (data?.version === 3) {
        const projectIds = new Set(data.projects
          .filter((entry) => entry.name === scope.project)
          .map((entry) => entry.id));
        const itemIds = new Set(data.memberships
          .filter((membership) => projectIds.has(membership.projectId))
          .map((membership) => membership.itemId));
        return items.filter((item) => itemIds.has(item.id));
      }
      return items.filter((item) => item.project === scope.project);
    case "category":
      return items.filter((item) => item.category === scope.category);
    case "items": {
      const ids = new Set(scope.ids);
      return items.filter((item) => ids.has(item.id));
    }
    case "favorites":
      return items.filter((item) => item.favorite);
  }
}

export type ExportScopeLabel = "vault" | "type" | "project" | "category" | "selected" | "favorites";

export function scopeLabel(scope: ExportScope): ExportScopeLabel {
  if (scope.kind === "all") return "vault";
  if (scope.kind === "items") return "selected";
  return scope.kind;
}
