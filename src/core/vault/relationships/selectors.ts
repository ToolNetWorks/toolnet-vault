import type {
  ItemRelationship,
  VaultDataV3,
  VaultItem,
} from "../schema/types";

export interface RelatedItem {
  item: VaultItem;
  relationship: ItemRelationship;
  direction: "outgoing" | "incoming";
}

export function getRelatedItems(
  data: VaultDataV3,
  itemId: string,
): VaultItem[] {
  const relatedIds = new Set<string>();
  for (const relationship of data.relationships) {
    if (relationship.sourceId === itemId) relatedIds.add(relationship.targetId);
    if (relationship.targetId === itemId) relatedIds.add(relationship.sourceId);
  }
  return data.items.filter((item) => relatedIds.has(item.id));
}

export function getRelatedItemRecords(
  data: VaultDataV3,
  itemId: string,
): RelatedItem[] {
  const items = new Map(data.items.map((item) => [item.id, item]));
  const result: RelatedItem[] = [];
  for (const relationship of data.relationships) {
    if (relationship.sourceId === itemId) {
      const item = items.get(relationship.targetId);
      if (item) result.push({ item, relationship, direction: "outgoing" });
    }
    else if (relationship.targetId === itemId) {
      const item = items.get(relationship.sourceId);
      if (item) result.push({ item, relationship, direction: "incoming" });
    }
  }
  return result;
}
