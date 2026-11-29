import "server-only";

import {
  createClient,
  type Client,
} from "@libsql/client";

let client: Client | undefined;

export function getDatabase(): Client {
  if (client) return client;

  const url =
    process.env.TURSO_DATABASE_URL?.trim();

  const authToken =
    process.env.TURSO_AUTH_TOKEN?.trim();

  if (!url || !authToken) {
    throw new Error(
      "Turso configuration missing",
    );
  }

  const remoteUrl = new URL(
    url.replace(/^libsql:/, "https:"),
  );

  if (
    remoteUrl.protocol !== "https:" ||
    remoteUrl.username ||
    remoteUrl.password ||
    remoteUrl.search ||
    remoteUrl.hash
  ) {
    throw new Error(
      "Invalid remote database URL",
    );
  }

  client = createClient({
    url: remoteUrl.toString(),
    authToken,
  });

  return client;
}
