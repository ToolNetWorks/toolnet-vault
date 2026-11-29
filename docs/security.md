# ToolNet Vault Security

## Authentication

- Cloudflare Zero Trust Access with RS256 signature verification against remote JWKS.
- Dedicated application audience, issuer and admin email allowlist.
- Required subject, expiration and issued-at claims; future-issued tokens are rejected.
- Production requests must use the host (including any port) configured in `APP_URL`.
- Forwarded host headers cannot override the host allowlist. Host checks supplement JWT verification.

## Encryption and storage

- Client-side AES-256-GCM with Argon2id, random salt and encryption IV.
- Non-extractable Web Crypto key; the server only stores encrypted envelopes.
- Revision-based concurrency control on Turso writes.
- Encrypted IndexedDB offline snapshots, read-only offline access and encrypted backup files.

## Browser security

- Production `/` uses a fresh 128-bit CSP nonce per dynamic request, passed to the renderer
  through the request CSP and sent in the response CSP. Supplied CSP and nonce headers are discarded.
- JavaScript has no `unsafe-inline` or `unsafe-eval`; inline CSS remains permitted for compatibility.
- API writes require the configured host and exact HTTPS origin. When present, `Sec-Fetch-Site`
  must be `same-origin`; clients without Fetch Metadata must still provide a valid Origin and JWT.
- Private pages and API responses use `no-store`. Service Worker only caches the dedicated offline shell.
- Offline HTML and Service Worker retain their separate CSPs.
- Production HSTS uses `max-age=31536000`, without `includeSubDomains`.
- Frame embedding and cross-domain policy files are disabled.
- The vault locks on inactivity, page hiding and page exit, including while authentication or backup
  operations are in progress. A late result cannot reactivate a previous session.

## CI

GitHub Actions runs tests, TypeScript, ESLint, PWA generation, production build and a production
dependency audit on pushes and pull requests to `main`. A separate job runs the local production
security smoke test against a fresh isolated build. CI has read-only repository permissions, does
not need production credentials and does not deploy production.

## Local production security smoke test

Run `npm run security:smoke` on a machine with OpenSSL and Chrome/Chromium (`CHROME_BIN` may select a
non-default executable). The script copies the current source into a temporary directory inside the
repository (excluded from Git), builds production there without reading `.env.local`, and starts the
Next.js server behind local HTTPS. It creates a temporary RSA/JWKS issuer and TLS certificate, and
uses an HTTPS in-memory Hrana-compatible database fixture. Chrome headless then drives that build.
The fixture uses synthetic credentials, an example authenticator secret and a generated QR image.
The temporary build, certificates, keys, browser profile, downloaded backup and image are removed
when the test exits.

The completed run verified the following against the production build:

- Requests without a JWT, with a bad RSA signature, wrong issuer, wrong audience, expired JWT, or
  unexpected host were denied; a valid synthetic RS256 token was accepted.
- Production HSTS (`max-age=31536000`), `nosniff`, `DENY` framing, `no-referrer`, permissions policy,
  cross-domain policy and `private, no-store` response headers were present.
- CSP response nonces were present on inline framework scripts, changed between requests, and
  caller-supplied CSP/nonce headers did not replace the generated policy. React hydration completed
  with no hydration warnings or browser console/runtime errors.
- A generated synthetic QR image was decoded and imported; clipboard copy succeeded; encrypted
  backup download and restore completed, including duplicate handling.
- The Service Worker registered under its standalone CSP and saved an encrypted offline snapshot.
  Switching away from the page while the QR-image picker and backup picker were open locked the
  Vault before returning to the page.
- A cross-origin write was rejected, a same-origin authenticated write succeeded, and a stale
  revision returned HTTP 409.

The local smoke run does not exercise a live Cloudflare account, production Turso database, physical
camera, iOS/iPadOS file picker, or deployment proxy/CDN. Those environments still need deployment
or device validation.

## Limitations

- Offline snapshots cannot be remotely revoked. Old backups retain their original password.
- A compromised browser or deployment can expose decrypted data.
- Production Cloudflare/Turso authentication and iOS behavior require separate testing.
- File/image pickers may hide the page on iOS, causing the vault to lock; validate camera and picker
  behavior on-device before relying on those device-specific flows.
- This project has not undergone an independent audit.

## Deployment

Use HTTPS, a dedicated Cloudflare Access application and Turso database, and private environment
variables. Set `APP_URL=https://vault.toolnet.tech` and the dedicated application AUD. Direct
Vercel domain requests to private routes are denied. Static Next.js assets remain public.
Verify that the deployed proxy forwards the intended Host and never enable shared caching of
private responses. Do not commit credentials, backups or personal data. Keep independent recovery
codes outside the Vault.
