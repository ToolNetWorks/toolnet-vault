import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  verifyCloudflareAccess,
} from "@/core/auth/cloudflare";

import {
  readVault,
  writeVault,
} from "@/core/database/vault-repository";

import {
  MAX_BODY_BYTES,
  parseWriteRequest,
} from "@/core/sync/protocol";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

class BodyTooLargeError extends Error {}

function json(
  data: unknown,
  status = 200,
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control":
        "private, no-store, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function hasValidOrigin(
  request: NextRequest,
): boolean {
  const appUrl = process.env.APP_URL;
  const origin = request.headers.get("origin");

  if (!appUrl || !origin) return false;

  try {
    const expected = new URL(appUrl);

    if (expected.protocol !== "https:") {
      return false;
    }

    return origin === expected.origin;
  } catch {
    return false;
  }
}

async function readBody(
  request: NextRequest,
): Promise<unknown> {
  const length = request.headers.get(
    "content-length",
  );

  if (
    length !== null &&
    (
      !/^\d+$/.test(length) ||
      Number(length) > MAX_BODY_BYTES
    )
  ) {
    throw new BodyTooLargeError();
  }

  if (!request.body) {
    throw new Error("Missing request body");
  }

  const reader = request.body.getReader();

  const decoder = new TextDecoder(
    "utf-8",
    { fatal: true },
  );

  let received = 0;
  let body = "";

  try {
    while (true) {
      const chunk = await reader.read();

      if (chunk.done) break;

      received += chunk.value.byteLength;

      if (received > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        throw new BodyTooLargeError();
      }

      body += decoder.decode(
        chunk.value,
        { stream: true },
      );
    }

    body += decoder.decode();

    return JSON.parse(body);
  } finally {
    reader.releaseLock();
  }
}

export async function GET(
  request: NextRequest,
) {
  const user = await verifyCloudflareAccess(
    request.headers,
  );

  if (!user) {
    return json(
      { error: "UNAUTHORIZED" },
      401,
    );
  }

  try {
    const vault = await readVault();

    return json({ vault });
  } catch {
    return json(
      { error: "STORAGE_UNAVAILABLE" },
      503,
    );
  }
}

export async function PUT(
  request: NextRequest,
) {
  const user = await verifyCloudflareAccess(
    request.headers,
  );

  if (!user) {
    return json(
      { error: "UNAUTHORIZED" },
      401,
    );
  }

  if (!hasValidOrigin(request)) {
    return json(
      { error: "INVALID_ORIGIN" },
      403,
    );
  }

  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return json(
      { error: "UNSUPPORTED_MEDIA_TYPE" },
      415,
    );
  }

  let input;

  try {
    input = parseWriteRequest(
      await readBody(request),
    );
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return json(
        { error: "PAYLOAD_TOO_LARGE" },
        413,
      );
    }

    return json(
      { error: "INVALID_VAULT_DATA" },
      400,
    );
  }

  try {
    const revision = await writeVault(input);

    if (revision === null) {
      return json(
        { error: "REVISION_CONFLICT" },
        409,
      );
    }

    return json({
      success: true,
      revision,
    });
  } catch {
    return json(
      { error: "STORAGE_UNAVAILABLE" },
      503,
    );
  }
}
