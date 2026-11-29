import "server-only";

import {
  createRemoteJWKSet,
  jwtVerify,
} from "jose";

export interface AuthenticatedUser {
  id: string;
  email: string;
}

const teamDomain = (
  process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN ?? ""
)
  .trim()
  .replace(/^https:\/\//, "")
  .replace(/\/$/, "");

const audience = (
  process.env.CLOUDFLARE_ACCESS_AUD ?? ""
).trim();

const adminEmail = (
  process.env.ADMIN_EMAIL ?? ""
).trim().toLowerCase();

const validTeamDomain =
  /^[a-z0-9-]+\.cloudflareaccess\.com$/i.test(teamDomain);

const issuer = `https://${teamDomain}`;

const jwks = validTeamDomain
  ? createRemoteJWKSet(
      new URL(`${issuer}/cdn-cgi/access/certs`),
      {
        timeoutDuration: 5000,
        cooldownDuration: 30000,
        cacheMaxAge: 600000,
      },
    )
  : null;

export async function verifyCloudflareAccess(
  headers: Pick<Headers, "get">,
): Promise<AuthenticatedUser | null> {
  if (!jwks || !audience || !adminEmail) {
    return null;
  }

  const token = headers.get(
    "cf-access-jwt-assertion",
  );

  if (!token || token.length > 16384) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      jwks,
      {
        issuer,
        audience,
        algorithms: ["RS256"],
        requiredClaims: [
          "exp",
          "iat",
          "sub",
          "email",
        ],
        clockTolerance: 5,
      },
    );

    if (typeof payload.email !== "string") {
      return null;
    }

    if (
      typeof payload.sub !== "string" ||
      !payload.sub
    ) {
      return null;
    }

    const email = payload.email
      .trim()
      .toLowerCase();

    if (email !== adminEmail) {
      return null;
    }

    return {
      id: payload.sub,
      email,
    };
  } catch {
    return null;
  }
}
