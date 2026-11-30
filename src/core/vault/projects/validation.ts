import {
  MAX_COLOR_BYTES,
  MAX_ICON_BYTES,
  MAX_ID_BYTES,
  MAX_PROJECT_DESCRIPTION_BYTES,
  MAX_PROJECT_MEMBERSHIPS,
  MAX_TITLE_BYTES,
} from "../schema/limits";

import type {
  Project,
  ProjectMembership,
} from "../schema/types";

const encoder = new TextEncoder();

function bytes(value: string): number {
  return encoder.encode(value).byteLength;
}

function isText(
  value: unknown,
  max: number,
  required = false,
): value is string {
  return typeof value === "string" &&
    bytes(value) <= max &&
    (!required || value.trim().length > 0);
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" &&
    value !== null &&
    !Array.isArray(value);
}

function hasExactKeys(value: object, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key));
}

function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      !parsed.username &&
      !parsed.password;
  } catch {
    return false;
  }
}

export function validateProject(value: unknown): asserts value is Project {
  if (!isRecord(value) || !hasExactKeys(value, [
    "id",
    "name",
    "icon",
    "favorite",
    "pinned",
    "archived",
    "createdAt",
    "updatedAt",
    ...(Object.hasOwn(value, "description") ? ["description"] : []),
    ...(Object.hasOwn(value, "color") ? ["color"] : []),
    ...(Object.hasOwn(value, "repositoryUrl") ? ["repositoryUrl"] : []),
    ...(Object.hasOwn(value, "websiteUrl") ? ["websiteUrl"] : []),
  ])) {
    throw new Error("Project không hợp lệ.");
  }

  if (!isText(value.id, MAX_ID_BYTES, true) ||
      !isText(value.name, MAX_TITLE_BYTES, true) ||
      !isText(value.icon, MAX_ICON_BYTES, true) ||
      typeof value.favorite !== "boolean" ||
      typeof value.pinned !== "boolean" ||
      typeof value.archived !== "boolean" ||
      !isTimestamp(value.createdAt) ||
      !isTimestamp(value.updatedAt)) {
    throw new Error("Thông tin Project không hợp lệ.");
  }

  for (const field of ["description", "color", "repositoryUrl", "websiteUrl"] as const) {
    if (value[field] === undefined) continue;
    const max = field === "description"
      ? MAX_PROJECT_DESCRIPTION_BYTES
      : field === "color"
        ? MAX_COLOR_BYTES
        : 2048;
    if (!isText(value[field], max)) {
      throw new Error(`Trường Project ${field} không hợp lệ.`);
    }
  }

  if (typeof value.color === "string" &&
      value.color !== "" &&
      !/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value.color)) {
    throw new Error("Màu Project không hợp lệ.");
  }

  for (const field of ["repositoryUrl", "websiteUrl"] as const) {
    const url = value[field];
    if (typeof url === "string" && url !== "" && !isSafeHttpUrl(url)) {
      throw new Error(`URL Project ${field} không hợp lệ.`);
    }
  }
}

export function validateProjectMemberships(
  memberships: unknown,
  projects: readonly Project[],
  items: readonly { id: string }[],
): asserts memberships is ProjectMembership[] {
  if (!Array.isArray(memberships) || memberships.length > MAX_PROJECT_MEMBERSHIPS) {
    throw new Error("Danh sách membership Project không hợp lệ.");
  }

  const projectIds = new Set(projects.map((project) => project.id));
  const itemIds = new Set(items.map((item) => item.id));
  const pairs = new Set<string>();

  for (const membership of memberships) {
    if (!isRecord(membership) || !hasExactKeys(membership, ["projectId", "itemId"]) ||
        !isText(membership.projectId, MAX_ID_BYTES, true) ||
        !isText(membership.itemId, MAX_ID_BYTES, true) ||
        !projectIds.has(membership.projectId) ||
        !itemIds.has(membership.itemId)) {
      throw new Error("Membership Project chứa ID không hợp lệ.");
    }
    const pair = `${membership.projectId}\u0000${membership.itemId}`;
    if (pairs.has(pair)) {
      throw new Error("Membership Project bị trùng.");
    }
    pairs.add(pair);
  }
}
