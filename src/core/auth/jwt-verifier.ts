import { jwtVerify, type JWTVerifyGetKey } from "jose";

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface AccessConfig {
  issuer: string;
  audience: string;
  adminEmail: string;
}

export async function verifyAccessToken(
  token: string | null,
  config: AccessConfig,
  getKey: JWTVerifyGetKey,
): Promise<AuthenticatedUser | null> {
  const adminEmail = config.adminEmail.trim().toLowerCase();
  if (
    !token || token.length > 16384 ||
    !config.issuer || !config.audience.trim() || !adminEmail
  ) return null;
  try {
    const { payload } = await jwtVerify(token, getKey, {
      issuer: config.issuer,
      audience: config.audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "email"],
      clockTolerance: 5,
    });
    if (
      typeof payload.email !== "string" ||
      typeof payload.sub !== "string" || !payload.sub.trim() ||
      typeof payload.iat !== "number" || !Number.isSafeInteger(payload.iat) ||
      typeof payload.exp !== "number" || !Number.isSafeInteger(payload.exp)
    ) return null;
    const now = Math.floor(Date.now() / 1000);
    if (payload.iat > now + 5 || payload.exp <= payload.iat) return null;
    const email = payload.email.trim().toLowerCase();
    if (email !== adminEmail) return null;
    return { id: payload.sub, email };
  } catch {
    return null;
  }
}
