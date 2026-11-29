import type {
  SshItem,
} from "@/core/vault/schema/types";

export const SSH_CURRENCIES: readonly string[] = [
  "VND",
  "USD",
  "EUR",
];

export interface MonthlyCost {
  amount: number;
  currency: string;
}

export interface CostGroup {
  key: string;
  currency: string;
  total: number;
  count: number;
}

function currencyKey(item: SshItem): string {
  return (item.currency ?? "").trim().toUpperCase();
}

export function normalizedMonthly(
  item: SshItem,
): MonthlyCost | null {
  const currency = currencyKey(item);
  if (
    !currency ||
    typeof item.price !== "number" ||
    !Number.isFinite(item.price) ||
    item.price < 0
  ) {
    return null;
  }

  switch (item.billingCycle ?? "monthly") {
    case "monthly":
      return { amount: item.price, currency };
    case "quarterly":
      return { amount: item.price / 3, currency };
    case "yearly":
      return { amount: item.price / 12, currency };
    case "custom":
      return null;
  }
}

function groupBy(
  items: SshItem[],
  select: (item: SshItem) => string,
): CostGroup[] {
  const groups = new Map<
    string,
    CostGroup
  >();

  for (const item of items) {
    const cost = normalizedMonthly(item);
    if (!cost) continue;

    const key = select(item).trim() || "Không xác định";
    const mapKey = `${key}\u0000${cost.currency}`;
    const group = groups.get(mapKey);

    if (group) {
      group.total += cost.amount;
      group.count += 1;
      continue;
    }

    groups.set(mapKey, {
      key,
      currency: cost.currency,
      total: cost.amount,
      count: 1,
    });
  }

  return [...groups.values()].sort(
    (a, b) =>
      a.currency.localeCompare(b.currency) ||
      b.total - a.total ||
      a.key.localeCompare(b.key, "vi"),
  );
}

export function totalByCurrency(
  items: SshItem[],
): CostGroup[] {
  return groupBy(items, (item) => currencyKey(item));
}

export function costByProvider(
  items: SshItem[],
): CostGroup[] {
  return groupBy(
    items,
    (item) => item.provider || "Không xác định",
  );
}

export function costByProject(
  items: SshItem[],
): CostGroup[] {
  return groupBy(
    items,
    (item) => item.project || "Không xác định",
  );
}

export function formatCost(
  amount: number,
  currency: string,
): string {
  if (
    !Number.isFinite(amount) ||
    !currency.trim()
  ) {
    return "—";
  }

  try {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: currency.trim().toUpperCase(),
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("vi-VN")} ${currency.trim()}`;
  }
}
