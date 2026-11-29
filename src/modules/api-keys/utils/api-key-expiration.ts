export type ExpirationStatus =
  | "none"
  | "valid"
  | "expiring-30"
  | "expiring-7"
  | "expiring-24h"
  | "expired";

const DAY = 24 * 60 * 60 * 1000;

export function expirationStatus(
  value: string | undefined,
  now: number,
): ExpirationStatus {
  if (!value) return "none";

  const expiresAt = Date.parse(value);

  if (Number.isNaN(expiresAt)) return "none";

  if (expiresAt < now) return "expired";
  if (expiresAt <= now + DAY) return "expiring-24h";
  if (expiresAt <= now + 7 * DAY) return "expiring-7";
  if (expiresAt <= now + 30 * DAY) return "expiring-30";

  return "valid";
}

export function expirationLabel(
  status: ExpirationStatus,
): string {
  switch (status) {
    case "none":
      return "Không có ngày hết hạn";
    case "valid":
      return "Còn hạn";
    case "expiring-30":
      return "Sắp hết hạn trong 30 ngày";
    case "expiring-7":
      return "Sắp hết hạn trong 7 ngày";
    case "expiring-24h":
      return "Sắp hết hạn trong 24 giờ";
    case "expired":
      return "Đã hết hạn";
  }
}

export function isExpiringSoon(
  status: ExpirationStatus,
): boolean {
  return (
    status === "expiring-24h" ||
    status === "expiring-7" ||
    status === "expiring-30"
  );
}
