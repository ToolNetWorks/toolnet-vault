import {
  NextRequest,
  NextResponse,
} from "next/server";

import {
  verifyCloudflareAccess,
} from "@/core/auth/cloudflare";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
) {
  const user = await verifyCloudflareAccess(
    request.headers,
  );

  const headers = {
    "Cache-Control": "private, no-store",
  };

  if (!user) {
    return NextResponse.json(
      {
        authenticated: false,
      },
      {
        status: 401,
        headers,
      },
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        email: user.email,
      },
    },
    {
      headers,
    },
  );
}
