import type {
  NewVaultItem,
  PasswordItem,
} from "@/core/vault/schema/types";

const SERVICE_MARKS: Readonly<
  Record<string, string>
> = {
  google: "G",
  gmail: "M",
  github: "GH",
  cloudflare: "CF",
  vercel: "V",
  render: "R",
  turso: "T",
  neon: "N",
  facebook: "F",
  instagram: "IG",
  tiktok: "TT",
  youtube: "YT",
  telegram: "TG",
  openai: "AI",
  microsoft: "MS",
  apple: "A",
};

export type PasswordItemInput = Omit<
  PasswordItem,
  "id" | "createdAt" | "updatedAt"
>;

export const MASKED_PASSWORD = "••••••••";

export const SUGGESTED_CATEGORIES: readonly string[] = [
  "Cá nhân",
  "Công việc",
  "Development",
  "Hosting & Cloud",
  "Social Media",
  "Email",
  "AI Services",
  "Khác",
];

export function serviceName(
  item: PasswordItem,
): string {
  return item.serviceName || item.title || "Website";
}

export function serviceMonogram(
  item: PasswordItem,
): string {
  const name = serviceName(item)
    .trim()
    .toLowerCase();

  for (const [key, mark] of Object.entries(
    SERVICE_MARKS,
  )) {
    if (
      name === key ||
      name.startsWith(`${key} `) ||
      name.includes(`.${key}.`) ||
      name.includes(` ${key} `)
    ) {
      return mark;
    }
  }

  const letters = Array.from(
    serviceName(item).trim(),
  ).filter((character) =>
    /\p{L}|\p{N}/u.test(character),
  );

  if (!letters.length) return "•";

  return (letters[0] + (letters[1] ?? ""))
    .toUpperCase();
}

export function safeWebUrl(
  value: string,
): string | null {
  if (!value.trim()) return null;

  try {
    const parsed = new URL(value.trim());

    if (
      (parsed.protocol !== "http:" &&
        parsed.protocol !== "https:") ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatTimestamp(
  value: number,
): string {
  if (
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return "—";
  }

  return new Date(value).toLocaleString("vi-VN");
}

export function toNewPasswordInput(
  item: PasswordItem,
): PasswordItemInput {
  return {
    type: "password",
    title: item.title,
    serviceName: item.serviceName,
    websiteUrl: item.websiteUrl,
    username: item.username,
    email: item.email,
    password: item.password,
    category: item.category,
    project: item.project,
    tags: [...item.tags],
    notes: item.notes,
    totpId: item.totpId,
    favorite: item.favorite,
  };
}

export function isNewPasswordInput(
  value: Omit<
    PasswordItem,
    "id" | "createdAt" | "updatedAt"
  > | NewVaultItem,
): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    !Object.hasOwn(value, "id")
  );
}
