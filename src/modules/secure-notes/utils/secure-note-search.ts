import type { SecureNoteItem } from "@/core/vault/schema/types";
import type { ItemFilterState } from "@/components/vault/item-filters";

export const NOTE_CATEGORIES = ["Cá nhân", "Công việc", "Hướng dẫn triển khai", "Câu lệnh VPS", "Development", "Thông tin dự án", "Cấu hình hệ thống", "Troubleshooting", "Thông tin tài khoản", "Tài liệu bảo mật", "Khác"];

export function searchSecureNotes(items: SecureNoteItem[], filters: ItemFilterState): SecureNoteItem[] {
  const query = filters.query.toLocaleLowerCase();
  return items.filter((item) =>
    (!filters.favorite || item.favorite) &&
    (!filters.category || item.category === filters.category) &&
    (!filters.project || item.project === filters.project) &&
    [item.title, item.category, item.project, ...item.tags].some((value) => value.toLocaleLowerCase().includes(query)),
  ).sort((a, b) => {
    const pinned = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinned) return pinned;
    if (filters.sort === "name") return a.title.localeCompare(b.title);
    if (filters.sort === "created") return b.createdAt - a.createdAt;
    if (filters.sort === "favorite" && a.favorite !== b.favorite) return Number(b.favorite) - Number(a.favorite);
    return b.updatedAt - a.updatedAt;
  });
}
