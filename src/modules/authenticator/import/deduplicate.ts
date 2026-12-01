import type { ImportAccount, ImportResult } from "./types";

export interface ImportBatchCollection { size: number; parts: Record<number, { accounts: ImportAccount[]; skipped: number }> }
export function collectAuthenticatorBatch(previous: ImportBatchCollection | null, result: ImportResult): { collection: ImportBatchCollection | null; accounts: ImportAccount[]; skipped: number; complete: boolean } {
  if (!result.batch) return { collection: null, accounts: result.accounts, skipped: result.skipped, complete: true };
  const { size, index } = result.batch;
  if (!Number.isInteger(size) || size < 1 || size > 1000 || !Number.isInteger(index) || index < 0 || index >= size) throw new Error("Phần QR nhập không hợp lệ.");
  const collection: ImportBatchCollection = { size, parts: previous?.size === size ? { ...previous.parts } : {} };
  collection.parts[index] = { accounts: result.accounts, skipped: result.skipped };
  const received = Array.from({ length: size }, (_, part) => collection.parts[part]).filter((part) => part !== undefined);
  return { collection, accounts: received.flatMap((part) => part.accounts), skipped: received.reduce((total, part) => total + part.skipped, 0), complete: received.length === size };
}

export function previewAuthenticatorImport(existing: ImportAccount[], incoming: ImportAccount[]) {
  const seen = [...existing];
  return incoming.map((account) => {
    const sameIdentity = seen.find((entry) => identity(entry) === identity(account));
    const sameCredential = seen.some((entry) => credential(entry) === credential(account));
    const status: "new" | "duplicate" | "conflict" = sameIdentity && credential(sameIdentity) !== credential(account) ? "conflict" : sameCredential || sameIdentity ? "duplicate" : "new";
    if (status === "new") seen.push(account);
    return { account, status };
  });
}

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
