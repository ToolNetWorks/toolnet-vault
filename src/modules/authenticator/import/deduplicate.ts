import type { ImportAccount } from "./types";

function identity(
  item: ImportAccount,
): string {
  return JSON.stringify([
    item.issuer.trim().toLowerCase(),
    item.account.trim().toLowerCase(),
  ]);
}

function credential(
  item: ImportAccount,
): string {
  return JSON.stringify([
    item.secret
      .toUpperCase()
      .replace(/\s+/g, "")
      .replace(/=+$/, ""),
    item.algorithm,
    item.digits,
    item.period,
  ]);
}

export function prepareImport(
  existing: ImportAccount[],
  incoming: ImportAccount[],
): {
  accepted: ImportAccount[];
  duplicates: number;
} {
  const identities = new Set(
    existing.map(identity),
  );

  const credentials = new Set(
    existing.map(credential),
  );

  const accepted: ImportAccount[] = [];

  let duplicates = 0;

  for (const item of incoming) {
    const id = identity(item);
    const key = credential(item);

    if (
      identities.has(id) ||
      credentials.has(key)
    ) {
      duplicates += 1;
      continue;
    }

    identities.add(id);
    credentials.add(key);

    accepted.push(item);
  }

  return { accepted, duplicates };
}
