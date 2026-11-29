import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  verifyCloudflareAccess,
} from "@/core/auth/cloudflare";

export async function proxy(
  request: NextRequest,
) {
  const isPreview =
    process.env.NODE_ENV === "development" &&
    process.env.VAULT_UI_PREVIEW === "true" &&
    request.nextUrl.pathname === "/preview";

  if (isPreview) {
    return NextResponse.next();
  }

  const user = await verifyCloudflareAccess(
    request.headers,
  );

  if (!user) {
    return new NextResponse(
      "Access denied",
      {
        status: 403,
        headers: {
          "Cache-Control": "no-store",
          "Content-Type":
            "text/plain; charset=utf-8",
        },
      },
    );
  }

  const response = NextResponse.next();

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
