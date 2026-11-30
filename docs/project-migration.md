# Project Migration (V2 → V3)

Migration is a pure client-side transformation performed only after unlock and
only when an explicit V3 write build flag is enabled. It does not change the
Master Password, AES key, KDF salt, envelope version, or Quick Unlock. The V3
payload is encrypted using the existing AES-256-GCM envelope and committed via
the existing revision CAS path.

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
receive HTTP 426 rather than overwriting V3 data. Neither the V3 client flag nor
the production server minimum is enabled by this task.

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
