import type {
  VaultEnvelope,
} from "../crypto/types";

import type {
  StoredVault,
} from "../storage/indexed-db";

import {
  WRITE_PROTOCOL_HEADER,
  VAULT_WRITE_PROTOCOL_V2,
  writeProtocolForSchema,
  validateSyncEnvelope,
} from "./protocol";

const API_URL = "/api/vault";

async function requestVault(
  options: RequestInit,
): Promise<Response> {
  const response = await fetch(API_URL, {
    ...options,

    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",

    signal: AbortSignal.timeout(15000),
  });

  if (
    response.status === 401 ||
    response.status === 403
  ) {
    throw new Error(
      "Phiên đăng nhập không hợp lệ. Vui lòng tải lại ứng dụng.",
    );
  }

  if (response.status === 409) {
    throw new Error(
      "Vault đã được cập nhật trên thiết bị khác.",
    );
  }

  if (response.status === 426) {
    throw new Error(
      "Ứng dụng cần được cập nhật trước khi ghi Vault. Vui lòng tải lại trang.",
    );
  }

  if (!response.ok) {
    throw new Error(
      "Không thể kết nối kho dữ liệu.",
    );
  }

  return response;
}

export async function readRemoteVault():
  Promise<StoredVault | null> {
  const response = await requestVault({
    method: "GET",
  });

  const result = await response.json();

  if (result.vault === null) {
    return null;
  }

  const record = result.vault;

  if (
    !record ||
    record.id !== "primary" ||
    !Number.isSafeInteger(record.revision) ||
    record.revision < 1 ||
    !Number.isSafeInteger(record.updatedAt) ||
    record.updatedAt < 0
  ) {
    throw new Error(
      "Invalid remote vault record",
    );
  }

  validateSyncEnvelope(record.envelope);

  return {
    id: record.id,
    revision: record.revision,
    updatedAt: record.updatedAt,
    envelope: record.envelope,
  };
}

export async function saveRemoteVault(
  envelope: VaultEnvelope,
  expectedRevision: number,
  schemaVersion = 2,
): Promise<number> {
  validateSyncEnvelope(envelope);

  const response = await requestVault({
    method: "PUT",

    headers: {
      "Content-Type": "application/json",
      [WRITE_PROTOCOL_HEADER]: String(
        schemaVersion === 2
          ? VAULT_WRITE_PROTOCOL_V2
          : writeProtocolForSchema(schemaVersion),
      ),
    },

    body: JSON.stringify({
      expectedRevision,
      envelope,
    }),
  });

  const result = await response.json();

  if (
    result.success !== true ||
    !Number.isSafeInteger(result.revision) ||
    result.revision !== expectedRevision + 1
  ) {
    throw new Error(
      "Invalid sync response",
    );
  }

  return result.revision;
}
