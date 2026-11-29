import type { CustomItem } from "@/core/vault/schema/types";
import type { ItemFilterState } from "@/components/vault/item-filters";
import { displayFieldLabel, fieldIsSensitive } from "./custom-item";

export function searchCustomItems(items: CustomItem[], filters: ItemFilterState): CustomItem[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return items.filter((item) => {
    const fields = item.fields.flatMap((field) => [
      field.key,
      displayFieldLabel(field),
      // Do not make secret values searchable. Non-sensitive text remains useful
      // for local search without placing a secret in a result label.
      ...(fieldIsSensitive(field) ? [] : [field.value]),
    ]);
    return (!filters.favorite || item.favorite) &&
      (!filters.category || item.category === filters.category) &&
      (!filters.project || item.project === filters.project) &&
      [item.title, item.category, item.project, ...item.tags, ...fields]
        .some((value) => value.toLocaleLowerCase().includes(query));
  }).sort((a, b) => {
    if (filters.sort === "name") return a.title.localeCompare(b.title);
    if (filters.sort === "created") return b.createdAt - a.createdAt;
    if (filters.sort === "favorite" && a.favorite !== b.favorite) return Number(b.favorite) - Number(a.favorite);
    return b.updatedAt - a.updatedAt;
  });
}
