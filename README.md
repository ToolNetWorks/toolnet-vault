# ToolNet Vault

Personal encrypted vault and two-factor authenticator.

Version **1.2.0** completes the UI/UX redesign audit. See the
[release notes](docs/release-v1.2.0.md) and
[final QA evidence](docs/qa/task-11-7-7/README.md), including the limits of
browser emulation and the physical iPhone acceptance checklist.

## Features

- Projects with shared original credentials, service groups and item relationships (Schema V3, write protocol 4)
- Projects-first navigation, unified item forms and linked item details
- TOTP authenticator
- Encrypted password manager with TOTP links
- Encrypted API key and token manager with copy tools
- Encrypted VPS and SSH credential manager with connection tools
- Encrypted environment variables manager with lossless ENV editing
- Encrypted Secure Notes with local Markdown preview
- Encrypted Recovery Codes with local import and usage tracking
- Encrypted Custom Items with typed fields and local templates
- Client-only password, passphrase, PIN, token and UUID generator (Web Crypto)
- Local Dashboard, metadata-only Global Search and Security Health
- QR camera and image import
- Google Authenticator migration
- AES-256-GCM encryption
- Argon2id master password
- Encrypted Turso synchronization
- PWA for mobile and desktop
- Read-only offline Authenticator (TOTP only)
- Encrypted backup and restore
- Universal import from 13 password managers/formats with an 8-step wizard
- Encrypted full/subset backup and controlled plaintext export with reauthentication
- Master password rotation
- Cloudflare Zero Trust Access
- Automatic vault locking

## Technology

Next.js, React, TypeScript, Turso, Web Crypto, IndexedDB, Service Worker and Cloudflare Access.

## Development

```bash
npm ci
cp .env.example .env.local
npm run dev -- --hostname 127.0.0.1 --port 3100
```

Configure `VAULT_UI_PREVIEW=true` and open `/preview` for local UI testing.
Use only synthetic data during development.

## Quality checks

```bash
npm test
npx tsc --noEmit
npx eslint src tests scripts
npm run build
npm run security:smoke
npm audit --omit=dev
npm audit
```

The production security smoke test needs OpenSSL and Chrome/Chromium.

## Documentation

- [Release V1.2.0 — final UI/UX audit and compatible rollback](docs/release-v1.2.0.md)
- [Changelog](CHANGELOG.md)
- [Release V1.1.0 readiness, integration audit and rollout](docs/release-v1.1.0.md)
- [Release V1.0.0](docs/release-v1.0.0.md)
- [Security](docs/security.md)
- [Threat model](docs/threat-model.md)
- [Security audit & production verification](docs/security-audit.md)
- [Deployment](docs/deployment.md)
- [PWA and offline mode](docs/pwa-offline.md)
- [Backup and restore](docs/backup-restore.md)
- [Vault schema V2](docs/vault-schema-v2.md)
- [Schema V2 production rollout](docs/schema-v2-rollout.md)
- [Project architecture](docs/project-architecture.md)
- [Project manager & workspace](docs/project-manager.md)
- [Smart item linking & service groups](docs/smart-linking.md)
- [Item relationships](docs/item-relationships.md)
- [Project migration](docs/project-migration.md)
- [Vault migration](docs/vault-migration.md)
- [Password manager](docs/password-manager.md)
- [API key manager](docs/api-key-manager.md)
- [VPS and SSH manager](docs/ssh-manager.md)
- [Environment variables manager](docs/environment-manager.md)
- [Secure Notes](docs/secure-notes.md)
- [Recovery Codes](docs/recovery-codes.md)
- [Custom Items & Password Generator](docs/custom-items-password-generator.md)
- [Dashboard](docs/dashboard.md)
- [Global Search](docs/global-search.md)
- [Security Health](docs/security-health.md)
- [Import & Export](docs/import-export.md)
- [Import formats](docs/import-formats.md)
- [Import security](docs/import-security.md)
- [Export security](docs/export-security.md)
- [Personal vault roadmap](docs/personal-vault-roadmap.md)

## Security notice

Production use requires HTTPS and a correctly configured Cloudflare Access application.
Keep independent backups. Never commit credentials or personal vault data.
This project has not undergone an independent security audit.
