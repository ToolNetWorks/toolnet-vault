import {
  VAULT_ITEM_TYPES,
} from "../schema/types";

import type {
  CustomItem,
  EnvironmentItem,
  SshItem,
  VaultDataWithItems,
  VaultItem,
  VaultItemFor,
  VaultItemType,
} from "../schema/types";

function customSearchFields(item: CustomItem): string[] {
  return item.fields.flatMap((field) => [
    field.key,
    field.label ?? "",
  ]);
}

function sshSearchFields(item: SshItem): string[] {
  return [
    item.serverName,
    item.host,
    item.hostname ?? "",
    item.ipv4 ?? "",
    item.ipv6 ?? "",
    item.username,
    item.provider,
    item.region ?? "",
    item.operatingSystem ?? "",
    item.osVersion ?? "",
    item.datacenter ?? "",
    item.serverId ?? "",
    item.project ?? "",
    item.category,
    item.instanceType ?? "",
    ...(item.tags ?? []),
  ];
}

function environmentSearchFields(
  item: EnvironmentItem,
): string[] {
  const keys = item.rawContent
    .split(/\r?\n/)
    .map((line) =>
      /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(
        line,
      )?.[1] ?? "",
    )
    .filter(Boolean);

  return [
    item.title,
    item.projectName,
    item.serviceName ?? "",
    item.filename,
    item.relativePath ?? "",
    item.environment,
    item.project,
    item.category,
    ...(item.tags ?? []),
    ...keys,
  ];
}

export function itemTitle(
  item: VaultItem,
): string {
  if (item.type === "totp") {
    return item.title ?? item.issuer;
  }
  return item.title;
}

/** Legacy UI compatibility view; the persisted V3 payload stays single-source. */
function itemView(data: VaultDataWithItems, item: VaultItem): VaultItem {
  if (data.version !== 3) return item;
  if (item.type === "password") {
    const link = data.relationships.find((relationship) =>
      relationship.type === "authenticates" && relationship.targetId === item.id && data.items.some((entry) => entry.id === relationship.sourceId && entry.type === "totp"));
    return link ? { ...item, totpId: link.sourceId } : item;
  }
  if (item.type === "recovery_codes") {
    const links = data.relationships.filter((relationship) =>
      relationship.type === "recovery_for" && relationship.sourceId === item.id);
    const password = links.find((link) =>
      data.items.some((candidate) => candidate.id === link.targetId && candidate.type === "password"));
    const totp = links.find((link) =>
      data.items.some((candidate) => candidate.id === link.targetId && candidate.type === "totp"));
    if (!password && !totp) return item;
    return {
      ...item,
      ...(password ? { passwordId: password.targetId } : {}),
      ...(totp ? { totpId: totp.targetId } : {}),
    };
  }
  return item;
}

export function getItemsByType<T extends VaultItemType>(
  data: VaultDataWithItems,
  type: T,
): VaultItemFor<T>[] {
  return data.items.filter(
    (item): item is VaultItemFor<T> =>
      item.type === type,
  ).map((item) => itemView(data, item) as VaultItemFor<T>);
}

export function getItemById(
  data: VaultDataWithItems,
  id: string,
): VaultItem | undefined {
  if (!id) return undefined;
  const item = data.items.find(
    (item) => item.id === id,
  );
  return item ? itemView(data, item) : undefined;
}

export function getTotpItems(
  data: VaultDataWithItems,
): VaultItemFor<"totp">[] {
  return getItemsByType(data, "totp");
}

export function searchItems(
  data: VaultDataWithItems,
  query: string,
): VaultItem[] {
  const keyword = query.trim().toLowerCase();

  if (!keyword) {
    return [...data.items];
  }

  return data.items.filter((item) => {
    const projectNames = data.version === 3
      ? data.projects
        .filter((project) => data.memberships.some((membership) =>
          membership.projectId === project.id && membership.itemId === item.id))
        .map((project) => project.name)
      : [];
    const fields: string[] = [
      itemTitle(item),
      item.category,
      item.project ?? "",
      ...(item.tags ?? []),
      ...projectNames,
      item.type === "totp"
        ? item.account
        : item.type === "password"
          ? item.serviceName
          : item.type === "api_key"
            ? item.provider
            : item.type === "ssh"
              ? sshSearchFields(item).join(" ")
              : item.type === "environment"
                ? environmentSearchFields(item).join(" ")
                  : item.type === "recovery_codes"
                    ? item.service
                    : item.type === "custom"
                      ? customSearchFields(item).join(" ")
                    : "",
    ];

    return fields.some((field) =>
      field.toLowerCase().includes(keyword),
    );
  });
}

export function filterByCategory(
  data: VaultDataWithItems,
  category: string,
): VaultItem[] {
  const value = category.trim().toLowerCase();
  if (!value) return [...data.items];
  return data.items.filter(
    (item) =>
      item.category.trim().toLowerCase() === value,
  );
}

export function filterByProject(
  data: VaultDataWithItems,
  project: string,
): VaultItem[] {
  const value = project.trim().toLowerCase();
  if (!value) return [...data.items];
  if (data.version === 3) {
    const projectIds = new Set(
      data.projects
        .filter((project) => project.name.trim().toLowerCase() === value)
        .map((project) => project.id),
    );
    const itemIds = new Set(
      data.memberships
        .filter((membership) => projectIds.has(membership.projectId))
        .map((membership) => membership.itemId),
    );
    return data.items.filter((item) => itemIds.has(item.id));
  }
  return data.items.filter(
    (item) =>
      (item.project ?? "").trim().toLowerCase() ===
        value,
  );
}

export function filterByTags(
  data: VaultDataWithItems,
  tags: string[],
): VaultItem[] {
  if (!tags.length) return [...data.items];

  const expected = new Set(
    tags.map((tag) => tag.trim().toLowerCase()),
  );

  return data.items.filter((item) => {
    const actual = new Set(
      (item.tags ?? []).map((tag) =>
        tag.trim().toLowerCase(),
      ),
    );
    return [...expected].every((tag) =>
      actual.has(tag),
    );
  });
}

export function countByType(
  data: VaultDataWithItems,
): Record<VaultItemType, number> {
  const result = Object.fromEntries(
    VAULT_ITEM_TYPES.map((type) => [type, 0]),
  ) as Record<VaultItemType, number>;

  for (const item of data.items) {
    result[item.type] += 1;
  }

  return result;
}
