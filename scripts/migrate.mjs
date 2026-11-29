import { createClient } from "@libsql/client";
import { readFile } from "node:fs/promises";

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url || !authToken) {
    throw new Error(
      "Missing Turso environment variables",
    );
  }

  if (
    !url.startsWith("libsql://") &&
    !url.startsWith("https://")
  ) {
    throw new Error("Invalid remote database URL");
  }

  const client = createClient({
    url: url.replace(/^libsql:/, "https:"),
    authToken,
  });

  try {
    const migration = await readFile(
      new URL(
        "../migrations/001_create_vault.sql",
        import.meta.url,
      ),
      "utf8",
    );

    await client.execute(migration);

    await client.execute(
      "SELECT id FROM encrypted_vaults LIMIT 1",
    );

    console.log("SUCCESS: Turso connected");
    console.log("SUCCESS: Vault table ready");
  } finally {
    client.close();
  }
}

main().catch(() => {
  console.error(
    "FAILED: Check Turso URL, token and connection",
  );

  process.exitCode = 1;
});
