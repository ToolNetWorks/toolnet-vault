import type {
  SshItem,
} from "@/core/vault/schema/types";

export type RenewalStatus =
  | "none"
  | "valid"
  | "expiring-30"
  | "expiring-7"
  | "expiring-24h"
  | "expired";

export const RENEWAL_STATUSES: readonly RenewalStatus[] = [
  "expired",
  "expiring-24h",
  "expiring-7",
  "expiring-30",
  "valid",
  "none",
];

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

export function renewalDate(
  item: SshItem,
): string {
  return item.nextRenewalAt || item.expiresAt || "";
}

export function parseRenewalDate(
  value: string,
): number | null {
  if (!value || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function daysUntil(
  value: string,
  now: number,
): number | null {
  const parsed = parseRenewalDate(value);
  if (parsed === null) return null;
  return Math.ceil((parsed - now) / DAY);
}

export function renewalStatus(
  value: string,
  now: number,
): RenewalStatus {
  const parsed = parseRenewalDate(value);
  if (parsed === null) return "none";

  const remaining = parsed - now;
  if (remaining < 0) return "expired";
  if (remaining <= HOUR) return "expiring-24h";
  if (remaining <= 7 * DAY) return "expiring-7";
  if (remaining <= 30 * DAY) return "expiring-30";
  return "valid";
}

export function renewalLabel(
  status: RenewalStatus,
): string {
  switch (status) {
    case "none":
      return "Không có ngày gia hạn";
    case "valid":
      return "Còn hạn";
    case "expiring-30":
      return "Sắp hết hạn · 30 ngày";
    case "expiring-7":
      return "Sắp hết hạn · 7 ngày";
    case "expiring-24h":
      return "Sắp hết hạn · 24 giờ";
    case "expired":
      return "Đã hết hạn";
  }
}

export function isRenewalSoon(
  status: RenewalStatus,
): boolean {
  return (
    status === "expiring-24h" ||
    status === "expiring-7" ||
    status === "expiring-30"
  );
}

export function renewalValue(
  value: string,
): number {
  const parsed = parseRenewalDate(value);
  return parsed === null
    ? Number.MAX_SAFE_INTEGER
    : parsed;
}
