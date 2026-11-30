# Project Migration (V2 → V3)

Migration is a pure client-side transformation performed only after unlock and
only when an explicit V3 write build flag is enabled. It does not change the
Master Password, AES key, KDF salt, envelope version, or Quick Unlock. The V3
payload is encrypted using the existing AES-256-GCM envelope and committed via
the existing revision CAS path.

After the production rollout, refresh the application, unlock with the existing
Master Password or Quick Unlock, open **Projects**, and choose **Nâng cấp Vault
lên V3**. This explicit action also accepts V1 input; a separate V2 migration is
not required. Wait for the Project list and synced status before editing.
If a revision conflict occurs, unlock again to load the latest Vault and retry.
Opening Projects alone never migrates data. **Cài đặt → Thông tin kỹ thuật** shows the
persisted schema after migration. Protocol 1–3 writes are blocked once the server
minimum is 4, so an unmigrated V1/V2 Vault must be upgraded before saving edits.

## Legacy project strings

Each distinct, non-empty V2 `project` string is converted to a Project. Its ID
is a deterministic SHA-256-derived ID of the exact UTF-8 string. Equal strings
map to the same migrated project; case, whitespace, and spelling variants are
not normalized or merged. Memberships point from that project ID to the
original item ID. Category, tags, item IDs, and item contents are otherwise
preserved.

The migration clears legacy project names from items, translates existing
Password/TOTP and Recovery Codes links to relationships, and validates the
complete candidate before returning it. A dangling old relationship or any
invalid reference aborts migration; no partial write occurs. Applying migration
to an already-valid V3 payload is an identity operation, and V1 input first
uses the existing in-memory V1 → V2 normalization.

## Compatibility and staged activation

V1/V2 validation rejects schema V3, and V3 cannot be downgraded or written using
a V1/V2 storage target. The updated client writes V3 using protocol 4 while
retaining the separately configured server minimum. Raising that minimum to 4
is required before any client can migrate production data, so older clients
receive HTTP 426 rather than overwriting V3 data. Production activation is
recorded in [Release v1.1.0](https://github.com/ToolNetWorks/toolnet-vault/releases/tag/v1.1.0).

TASK 11.3 adds optional encrypted service groups and its own default-off write
flag. Follow [smart-linking.md](smart-linking.md) for protocol 4 activation and
compatibility requirements before writing extended V3 payloads.

Full encrypted backups preserve all V3 collections. Selected-item and
project-scoped encrypted backups include only selected items, their project
memberships, and relationships whose two endpoints are selected. Restore
merges project IDs and item IDs, remapping collisions without overwriting
credentials; missing or conflicted item endpoints do not produce dangling
relationships. Same-named projects with distinct IDs remain distinct.

Offline snapshots and master-password rekey continue to operate on the
encrypted envelope; offline UI remains TOTP-only. See
[backup and restore](backup-restore.md).
