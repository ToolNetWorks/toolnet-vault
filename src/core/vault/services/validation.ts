import type { VaultDataV3 } from "../schema/types";
import { MAX_ID_BYTES, MAX_TITLE_BYTES, MAX_PROJECTS, MAX_PROJECT_MEMBERSHIPS } from "../schema/limits";

const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.trim().length > 0 && new TextEncoder().encode(value).length <= max;
const keys = (value: object, expected: string[]) => Object.keys(value).length === expected.length && expected.every((key) => Object.hasOwn(value, key));

export function validateServiceGroups(data: Pick<VaultDataV3, "projects" | "items" | "memberships"> & { serviceGroups?: unknown; serviceMemberships?: unknown }) {
  if (data.serviceGroups === undefined && data.serviceMemberships === undefined) return;
  if (!Array.isArray(data.serviceGroups) || !Array.isArray(data.serviceMemberships) || data.serviceGroups.length > MAX_PROJECTS || data.serviceMemberships.length > MAX_PROJECT_MEMBERSHIPS) throw new Error("Danh sách nhóm dịch vụ không hợp lệ.");
  const projects = new Set(data.projects.map((project) => project.id));
  const items = new Set(data.items.map((item) => item.id));
  const ids = new Set<string>();
  const groups = new Map<string, string[]>();
  const memberships = new Set(data.memberships.map((link) => `${link.projectId}\0${link.itemId}`));
  for (const group of data.serviceGroups) {
    if (!record(group) || !keys(group, ["id", "name", "provider", "projectIds", "createdAt", "updatedAt"]) || !text(group.id, MAX_ID_BYTES) || ids.has(group.id) || !text(group.name, MAX_TITLE_BYTES) || !text(group.provider, MAX_TITLE_BYTES) || !Array.isArray(group.projectIds) || !group.projectIds.length || group.projectIds.length > MAX_PROJECTS || new Set(group.projectIds).size !== group.projectIds.length || group.projectIds.some((id) => typeof id !== "string" || !projects.has(id)) || !Number.isSafeInteger(group.createdAt) || !Number.isSafeInteger(group.updatedAt) || Number(group.createdAt) < 0 || Number(group.updatedAt) < 0) throw new Error("Nhóm dịch vụ chứa ID hoặc metadata không hợp lệ.");
    ids.add(group.id); groups.set(group.id, group.projectIds as string[]);
  }
  const unique = new Set<string>();
  for (const link of data.serviceMemberships) {
    if (!record(link) || !keys(link, ["groupId", "itemId"]) || !text(link.groupId, MAX_ID_BYTES) || !text(link.itemId, MAX_ID_BYTES) || !items.has(link.itemId) || !groups.has(link.groupId) || !groups.get(link.groupId)!.some((id) => memberships.has(`${id}\0${link.itemId}`))) throw new Error("Liên kết nhóm dịch vụ không hợp lệ.");
    const key = `${link.groupId}\0${link.itemId}`;
    if (unique.has(key)) throw new Error("Liên kết nhóm dịch vụ bị trùng.");
    unique.add(key);
  }
}
