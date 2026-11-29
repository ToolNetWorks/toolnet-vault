import type {
  VaultDataV2,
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
  data: VaultDataV2 | null,
  scope: ExportScope,
): VaultItem[] {
  const items = data?.items ?? [];
  switch (scope.kind) {
    case "all":
      return [...items];
    case "type":
      return items.filter((item) => item.type === scope.type);
    case "project":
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
