import {
  MAX_ITEM_RELATIONSHIPS,
} from "../schema/limits";

import type {
  ItemRelationship,
  ItemRelationshipType,
  VaultDataV3,
} from "../schema/types";

import { validateV3Data } from "../validation/validate";

function finish(data: VaultDataV3): VaultDataV3 {
  validateV3Data(data);
  return data;
}

export function createItemRelationship(
  data: VaultDataV3,
  sourceId: string,
  targetId: string,
  type: ItemRelationshipType,
): VaultDataV3 {
  validateV3Data(data);
  if (sourceId === targetId) throw new Error("Không thể liên kết item với chính nó.");
  if (!data.items.some((item) => item.id === sourceId) ||
      !data.items.some((item) => item.id === targetId)) {
    throw new Error("Item relationship không tồn tại.");
  }
  if (data.relationships.some((relationship) =>
    relationship.type === type && ((relationship.sourceId === sourceId && relationship.targetId === targetId) || (type === "related_to" && relationship.sourceId === targetId && relationship.targetId === sourceId)))) {
    throw new Error("Relationship đã tồn tại.");
  }
  if (data.relationships.length >= MAX_ITEM_RELATIONSHIPS) {
    throw new Error("Đã đạt giới hạn relationship.");
  }

  const relationship: ItemRelationship = { sourceId, targetId, type };
  return finish({
    ...data,
    relationships: [...data.relationships, relationship],
  });
}

export function removeItemRelationship(
  data: VaultDataV3,
  sourceId: string,
  targetId: string,
  type: ItemRelationshipType,
): VaultDataV3 {
  validateV3Data(data);
  return finish({
    ...data,
    relationships: data.relationships.filter((relationship) =>
      !(relationship.sourceId === sourceId &&
        relationship.targetId === targetId &&
        relationship.type === type)),
  });
}
