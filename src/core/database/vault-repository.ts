import "server-only";

import { getDatabase } from "./client";

import type {
  StoredVault,
} from "../storage/indexed-db";

import type {
  VaultWriteRequest,
} from "../sync/protocol";

import {
  validateSyncEnvelope,
} from "../sync/protocol";

const VAULT_ID = "primary";

export async function readVault():
  Promise<StoredVault | null> {
  const db = getDatabase();

  const result = await db.execute({
    sql: `
      SELECT
        id,
        envelope,
        revision,
        updated_at
      FROM encrypted_vaults
      WHERE id = ?
      LIMIT 1
    `,
    args: [VAULT_ID],
  });

  const row = result.rows[0];

  if (!row) return null;

  if (typeof row.envelope !== "string") {
    throw new Error("Invalid stored envelope");
  }

  const envelope: unknown = JSON.parse(
    row.envelope,
  );

  validateSyncEnvelope(envelope);

  const revision = Number(row.revision);
  const updatedAt = Number(row.updated_at);

  if (
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    !Number.isSafeInteger(updatedAt) ||
    updatedAt < 0
  ) {
    throw new Error("Invalid vault record");
  }

  return {
    id: VAULT_ID,
    revision,
    updatedAt,
    envelope,
  };
}

export async function writeVault(
  request: VaultWriteRequest,
): Promise<number | null> {
  const db = getDatabase();

  const {
    expectedRevision,
    envelope,
  } = request;

  validateSyncEnvelope(envelope);

  const serialized = JSON.stringify(envelope);

  const now = Date.now();

  if (expectedRevision === 0) {
    const result = await db.execute({
      sql: `
        INSERT INTO encrypted_vaults (
          id,
          envelope,
          revision,
          created_at,
          updated_at
        )
        VALUES (?, ?, 1, ?, ?)
        ON CONFLICT(id) DO NOTHING
      `,
      args: [
        VAULT_ID,
        serialized,
        now,
        now,
      ],
    });

    return result.rowsAffected === 1
      ? 1
      : null;
  }

  const result = await db.execute({
    sql: `
      UPDATE encrypted_vaults
      SET
        envelope = ?,
        revision = revision + 1,
        updated_at = ?
      WHERE id = ?
        AND revision = ?
    `,
    args: [
      serialized,
      now,
      VAULT_ID,
      expectedRevision,
    ],
  });

  if (result.rowsAffected !== 1) {
    return null;
  }

  return expectedRevision + 1;
}
