import {
  NextRequest,
  NextResponse,
} from "next/server";
import { randomBytes } from "node:crypto";
import { isAllowedHost } from "@/core/security/request-policy";
import { buildContentSecurityPolicy } from "@/core/security/csp";

import {
  verifyCloudflareAccess,
} from "@/core/auth/cloudflare";

function deny(): NextResponse {
  return new NextResponse("Access denied", {
    status: 403,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

export async function proxy(
  request: NextRequest,
) {
  const production = process.env.NODE_ENV === "production";
  const pathname = request.nextUrl.pathname;
  const isPreview =
    process.env.NODE_ENV === "development" &&
    process.env.VAULT_UI_PREVIEW === "true" &&
    request.nextUrl.pathname === "/preview";

  if (isPreview) {
    return NextResponse.next();
  }

  if (production && !isAllowedHost(request.headers, process.env.APP_URL)) {
    return deny();
  }

  const user = await verifyCloudflareAccess(
    request.headers,
  );

  if (!user) return deny();

  // Discard client-supplied policy headers before Next.js extracts its nonce.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-nonce");
  requestHeaders.delete("content-security-policy");
  const csp = production && pathname === "/"
    ? buildContentSecurityPolicy(randomBytes(16).toString("base64"))
    : null;
  if (csp) requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (csp) response.headers.set("Content-Security-Policy", csp);

  response.headers.set(
    "Cache-Control",
    "private, no-store, max-age=0",
  );

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
