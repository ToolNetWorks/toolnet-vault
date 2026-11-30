import {
  MAX_ID_BYTES,
  MAX_ITEM_RELATIONSHIPS,
} from "../schema/limits";

import {
  ITEM_RELATIONSHIP_TYPES,
  type ItemRelationship,
} from "../schema/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" &&
    value !== null &&
    !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    new TextEncoder().encode(value).byteLength <= MAX_ID_BYTES;
}

function hasExactKeys(value: object, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

export function validateItemRelationships(
  relationships: unknown,
  items: readonly { id: string }[],
): asserts relationships is ItemRelationship[] {
  if (!Array.isArray(relationships) || relationships.length > MAX_ITEM_RELATIONSHIPS) {
    throw new Error("Danh sách relationship không hợp lệ.");
  }

  const itemIds = new Set(items.map((item) => item.id));
  const unique = new Set<string>();
  for (const relationship of relationships) {
    if (!isRecord(relationship) || !hasExactKeys(relationship, ["sourceId", "targetId", "type"]) ||
        !isId(relationship.sourceId) ||
        !isId(relationship.targetId) ||
        relationship.sourceId === relationship.targetId ||
        !itemIds.has(relationship.sourceId) ||
        !itemIds.has(relationship.targetId) ||
        !ITEM_RELATIONSHIP_TYPES.includes(relationship.type as ItemRelationship["type"])) {
      throw new Error("Relationship chứa ID hoặc type không hợp lệ.");
    }

    const key = `${relationship.sourceId}\u0000${relationship.targetId}\u0000${relationship.type}`;
    if (unique.has(key)) {
      throw new Error("Relationship bị trùng.");
    }
    unique.add(key);
  }
}
