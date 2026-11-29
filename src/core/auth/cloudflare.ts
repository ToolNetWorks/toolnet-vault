import "server-only";

import {
  createRemoteJWKSet,
} from "jose";

import { verifyAccessToken, type AuthenticatedUser } from "./jwt-verifier";
export type { AuthenticatedUser } from "./jwt-verifier";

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

  return verifyAccessToken(
    headers.get("cf-access-jwt-assertion"),
    { issuer, audience, adminEmail },
    jwks,
  );
}
