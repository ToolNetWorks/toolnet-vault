import {
  VAULT_ITEM_TYPES,
} from "../schema/types";

import type {
  CustomItem,
  EnvironmentItem,
  SshItem,
  VaultDataV2,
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

export function getItemsByType<T extends VaultItemType>(
  data: VaultDataV2,
  type: T,
): VaultItemFor<T>[] {
  return data.items.filter(
    (item): item is VaultItemFor<T> =>
      item.type === type,
  );
}

export function getItemById(
  data: VaultDataV2,
  id: string,
): VaultItem | undefined {
  if (!id) return undefined;
  return data.items.find(
    (item) => item.id === id,
  );
}

export function getTotpItems(
  data: VaultDataV2,
): VaultItemFor<"totp">[] {
  return getItemsByType(data, "totp");
}

export function searchItems(
  data: VaultDataV2,
  query: string,
): VaultItem[] {
  const keyword = query.trim().toLowerCase();

  if (!keyword) {
    return [...data.items];
  }

  return data.items.filter((item) => {
    const fields: string[] = [
      itemTitle(item),
      item.category,
      item.project ?? "",
      ...(item.tags ?? []),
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
  data: VaultDataV2,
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
  data: VaultDataV2,
  project: string,
): VaultItem[] {
  const value = project.trim().toLowerCase();
  if (!value) return [...data.items];
  return data.items.filter(
    (item) =>
      (item.project ?? "").trim().toLowerCase() ===
        value,
  );
}

export function filterByTags(
  data: VaultDataV2,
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
  data: VaultDataV2,
): Record<VaultItemType, number> {
  const result = Object.fromEntries(
    VAULT_ITEM_TYPES.map((type) => [type, 0]),
  ) as Record<VaultItemType, number>;

  for (const item of data.items) {
    result[item.type] += 1;
  }

  return result;
}
