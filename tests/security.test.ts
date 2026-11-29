import test from "node:test";
import assert from "node:assert/strict";
import { SignJWT, generateKeyPair } from "jose";
import { randomBytes } from "node:crypto";
import { verifyAccessToken } from "../src/core/auth/jwt-verifier";
import { isAllowedHost, isAllowedWrite, parseAppUrl } from "../src/core/security/request-policy";
import { buildContentSecurityPolicy } from "../src/core/security/csp";

const APP_URL = "https://vault.example.com";
const config = {
  issuer: "https://test.cloudflareaccess.com",
  audience: "test-vault-audience",
  adminEmail: "admin@example.com",
};
const keys = generateKeyPair("RS256");
const otherKeys = generateKeyPair("RS256");
async function getKey() { return (await keys).publicKey; }

interface TokenOptions {
  issuer?: string;
  audience?: string;
  email?: string;
  expired?: boolean;
  future?: boolean;
  wrongKey?: boolean;
}

async function token(options: TokenOptions = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const issuedAt = options.expired ? now - 120 : options.future ? now + 120 : now;
  const expiration = options.expired ? now - 60 : issuedAt + 300;
  const pair = await (options.wrongKey ? otherKeys : keys);
  return new SignJWT({ email: options.email ?? config.adminEmail })
    .setProtectedHeader({ alg: "RS256" })
    .setSubject("test-user")
    .setIssuer(options.issuer ?? config.issuer)
    .setAudience(options.audience ?? config.audience)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiration)
    .sign(pair.privateKey);
}

test("Accepts a valid Access JWT", async () => {
  assert.deepEqual(await verifyAccessToken(await token(), config, getKey), {
    id: "test-user", email: config.adminEmail,
  });
});

test("Rejects missing or malformed JWT", async () => {
  for (const value of [null, "", "invalid", "x".repeat(16385)]) {
    assert.equal(await verifyAccessToken(value, config, getKey), null);
  }
});

test("Rejects incorrect JWT signature", async () => {
  assert.equal(await verifyAccessToken(await token({ wrongKey: true }), config, getKey), null);
});

test("Rejects incorrect JWT audience", async () => {
  assert.equal(await verifyAccessToken(await token({ audience: "another-app" }), config, getKey), null);
});

test("Rejects incorrect JWT issuer", async () => {
  assert.equal(await verifyAccessToken(await token({ issuer: "https://invalid.example" }), config, getKey), null);
});

test("Rejects non-admin email", async () => {
  assert.equal(await verifyAccessToken(await token({ email: "other@example.com" }), config, getKey), null);
});

test("Rejects expired JWT", async () => {
  assert.equal(await verifyAccessToken(await token({ expired: true }), config, getKey), null);
});

test("Rejects future-issued JWT", async () => {
  assert.equal(await verifyAccessToken(await token({ future: true }), config, getKey), null);
});

test("Rejects symmetric JWT algorithm", async () => {
  const now = Math.floor(Date.now() / 1000);
  const invalid = await new SignJWT({ email: config.adminEmail })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(config.issuer).setAudience(config.audience).setSubject("test-user")
    .setIssuedAt(now).setExpirationTime(now + 300).sign(randomBytes(32));
  assert.equal(await verifyAccessToken(invalid, config, getKey), null);
});

test("Accepts only the configured production host", () => {
  assert.equal(isAllowedHost(new Headers({ host: "vault.example.com" }), APP_URL), true);
  assert.equal(isAllowedHost(new Headers({ host: "project.vercel.app" }), APP_URL), false);
});

test("Rejects insecure application configuration", () => {
  for (const value of [
    undefined, "", "not-a-url", "http://vault.example.com",
    "https://user:pass@vault.example.com", "https://vault.example.com/path",
    "https://vault.example.com/?mode=test", "https://vault.example.com/#fragment",
  ]) assert.equal(parseAppUrl(value), null);
});

test("Accepts same-origin write", () => {
  assert.equal(isAllowedWrite(new Headers({
    host: "vault.example.com", origin: APP_URL, "sec-fetch-site": "same-origin",
  }), APP_URL), true);
});

test("Rejects cross-site writes and missing origin", () => {
  const cases = [
    { origin: "https://attacker.example" }, { origin: "null" }, {},
    { origin: APP_URL, "sec-fetch-site": "cross-site" },
    { origin: APP_URL, "sec-fetch-site": "same-site" },
    { origin: APP_URL, "sec-fetch-site": "none" },
  ];
  for (const item of cases) {
    const headers = new Headers({ host: "vault.example.com" });
    for (const [key, value] of Object.entries(item)) {
      if (value !== undefined) headers.set(key, value);
    }
    assert.equal(isAllowedWrite(headers, APP_URL), false);
  }
});

test("Rejects forged forwarded host", () => {
  assert.equal(isAllowedHost(new Headers({
    host: "project.vercel.app", "x-forwarded-host": "vault.example.com",
  }), APP_URL), false);
});

test("CSP restricts scripts and external connections", () => {
  const nonce = randomBytes(16).toString("base64");
  const policy = buildContentSecurityPolicy(nonce);
  const scripts = policy.split("; ").find((value) => value.startsWith("script-src "));
  assert.ok(scripts?.includes(`'nonce-${nonce}'`));
  assert.ok(scripts?.includes("'strict-dynamic'"));
  assert.equal(scripts?.includes("'unsafe-inline'"), false);
  assert.equal(policy.includes("'unsafe-eval'"), false);
  assert.ok(policy.includes("script-src-attr 'none'"));
  assert.ok(policy.includes("connect-src 'self'"));
  assert.ok(policy.includes("frame-ancestors 'none'"));
  assert.ok(policy.includes("worker-src 'self'"));
});

test("CSP rejects invalid nonce", () => {
  for (const nonce of ["invalid;script-src *", "", randomBytes(8).toString("base64"), "'\r\n"]) {
    assert.throws(() => buildContentSecurityPolicy(nonce));
  }
});

test("Requires all Access JWT claims with valid types and time ordering", async () => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: config.issuer, aud: config.audience, sub: "test-user",
    email: config.adminEmail, iat: now, exp: now + 300,
  };
  const malformed: Record<string, unknown>[] = [];
  for (const key of ["iss", "aud", "sub", "email", "iat", "exp"]) {
    const copy: Record<string, unknown> = { ...claims };
    delete copy[key];
    malformed.push(copy);
  }
  malformed.push(
    { ...claims, sub: " " }, { ...claims, sub: 123 },
    { ...claims, email: [] }, { ...claims, iat: "now" },
    { ...claims, exp: "later" }, { ...claims, iat: now + 0.5 },
    { ...claims, exp: now }, { ...claims, iat: now + 4, exp: now + 3 },
    { ...claims, nbf: now + 120 },
  );
  for (const payload of malformed) {
    const signed = await new SignJWT(payload)
      .setProtectedHeader({ alg: "RS256" }).sign((await keys).privateKey);
    assert.equal(await verifyAccessToken(signed, config, getKey), null);
  }
});

test("Normalizes admin email but fails closed with missing verifier configuration or unavailable key", async () => {
  const signed = await token({ email: " ADMIN@EXAMPLE.COM " });
  assert.deepEqual(await verifyAccessToken(signed, config, getKey), {
    id: "test-user", email: config.adminEmail,
  });
  for (const missing of [{ issuer: "" }, { audience: " " }, { adminEmail: " " }]) {
    assert.equal(await verifyAccessToken(signed, { ...config, ...missing }, getKey), null);
  }
  assert.equal(await verifyAccessToken(signed, config, async () => { throw new Error("JWKS unavailable"); }), null);
});

test("Rejects unsigned JWT and payload tampering", async () => {
  const signed = await token();
  const [header, payload, signature] = signed.split(".");
  const changed = Buffer.from(JSON.stringify({
    ...JSON.parse(Buffer.from(payload, "base64url").toString()), sub: "attacker",
  })).toString("base64url");
  assert.equal(await verifyAccessToken(`${header}.${changed}.${signature}`, config, getKey), null);
  const unsigned = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${payload}.`;
  assert.equal(await verifyAccessToken(unsigned, config, getKey), null);
});

test("Host and Origin policy fails closed and does not trust forwarded headers", () => {
  for (const headers of [
    new Headers(),
    new Headers({ host: "vault.example.com.attacker.test", origin: APP_URL }),
    new Headers({ host: "project.vercel.app", origin: APP_URL, "x-forwarded-host": "vault.example.com" }),
    new Headers({ host: "vault.example.com", origin: "http://vault.example.com" }),
    new Headers({ host: "vault.example.com", origin: APP_URL + "/" }),
  ]) assert.equal(isAllowedWrite(headers, APP_URL), false);
  assert.equal(isAllowedHost(new Headers({ host: "VAULT.EXAMPLE.COM" }), APP_URL), true);
  assert.equal(isAllowedWrite(new Headers({ host: "vault.example.com", origin: APP_URL }), APP_URL), true);
  assert.equal(isAllowedWrite(new Headers({ host: "vault.example.com", origin: APP_URL }), undefined), false);
  assert.equal(isAllowedHost(new Headers({ host: "vault.example.com" }), "https://vault.example.com:8443"), false);
});

test("Accepts a matching audience array and rejects arrays without the application audience", async () => {
  const now = Math.floor(Date.now() / 1000);
  const sign = async (audience: string[]) => new SignJWT({ email: config.adminEmail })
    .setProtectedHeader({ alg: "RS256" }).setSubject("test-user")
    .setIssuer(config.issuer).setAudience(audience)
    .setIssuedAt(now).setExpirationTime(now + 300)
    .sign((await keys).privateKey);
  assert.deepEqual(await verifyAccessToken(await sign([config.audience]), config, getKey), {
    id: "test-user", email: config.adminEmail,
  });
  assert.equal(await verifyAccessToken(await sign(["another-app", config.audience + "-suffix"]), config, getKey), null);
});

test("Rejects alternative RSA signature algorithms", async () => {
  const now = Math.floor(Date.now() / 1000);
  const pss = await crypto.subtle.generateKey({
    name: "RSA-PSS", modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256",
  }, true, ["sign", "verify"]);
  const signed = await new SignJWT({ email: config.adminEmail })
    .setProtectedHeader({ alg: "PS256" }).setSubject("test-user")
    .setIssuer(config.issuer).setAudience(config.audience)
    .setIssuedAt(now).setExpirationTime(now + 300)
    .sign(pss.privateKey);
  assert.equal(await verifyAccessToken(signed, config, getKey), null);
});

test("Normalizes the default HTTPS port but rejects non-canonical Host values", () => {
  assert.equal(isAllowedHost(new Headers({ host: "vault.example.com" }), "https://vault.example.com:443"), true);
  assert.equal(isAllowedHost(new Headers({ host: "VAULT.EXAMPLE.COM:443" }), APP_URL), false);
  assert.equal(isAllowedHost(new Headers({ host: "vault.example.com." }), APP_URL), false);
  assert.equal(isAllowedHost(new Headers({ host: " vault.example.com " }), APP_URL), true);
});

test("Rejects malformed Fetch Metadata and non-canonical Origin values", () => {
  for (const site of ["", "SAME-ORIGIN", "same-site", "none"]) {
    assert.equal(isAllowedWrite(new Headers({
      host: "vault.example.com", origin: APP_URL, "sec-fetch-site": site,
    }), APP_URL), false);
  }
  for (const origin of [
    "https://vault.example.com:443", "https://VAULT.example.com", "https://vault.example.com.",
  ]) {
    assert.equal(isAllowedWrite(new Headers({ host: "vault.example.com", origin }), APP_URL), false);
  }
});

test("CSP keeps strict script and containment directives", () => {
  const policy = buildContentSecurityPolicy(randomBytes(16).toString("base64"));
  for (const directive of [
    "default-src 'none'", "script-src-attr 'none'", "object-src 'none'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    "upgrade-insecure-requests", "worker-src 'self'", "manifest-src 'self'",
  ]) {
    assert.ok(policy.split("; ").includes(directive), `Missing directive: ${directive}`);
  }
  const script = policy.split("; ").find((value) => value.startsWith("script-src "));
  assert.ok(script?.includes("'strict-dynamic'"));
  assert.equal(script?.includes("'unsafe-inline'"), false);
  assert.equal(policy.includes("'unsafe-eval'"), false);
});
