import type { RecoveryCodesItem } from "@/core/vault/schema/types";
import type { ItemFilterState } from "@/components/vault/item-filters";
import { recoveryStatus } from "./recovery-status";

export function searchRecoveryCodes(items: RecoveryCodesItem[], filters: ItemFilterState): RecoveryCodesItem[] {
  const query = filters.query.toLocaleLowerCase();
  return items.filter((item) => (!filters.favorite || item.favorite) &&
    (!filters.category || item.category === filters.category) &&
    (!filters.project || item.project === filters.project) &&
    (!filters.provider || item.provider === filters.provider) &&
    (!filters.status || recoveryStatus(item.codes).level === filters.status) &&
    [item.title, item.provider ?? "", item.service, item.account, item.username ?? "", item.email ?? "", item.category, item.project, ...item.tags]
      .some((value) => value.toLocaleLowerCase().includes(query)),
  ).sort((a, b) => filters.sort === "name" ? a.title.localeCompare(b.title) :
    filters.sort === "created" ? b.createdAt - a.createdAt :
    filters.sort === "favorite" && a.favorite !== b.favorite ? Number(b.favorite) - Number(a.favorite) : b.updatedAt - a.updatedAt);
}
