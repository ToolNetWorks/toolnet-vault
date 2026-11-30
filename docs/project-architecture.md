# Project Architecture (Schema V3)

Projects are encrypted Vault metadata, not a separate database or credential
container. Schema V3 retains the existing eight item types and stores three
collections beside `items`:

- `projects`: stable project IDs and encrypted project metadata.
- `memberships`: `{ projectId, itemId }` links. This is the only authoritative
  project-membership source.
- `relationships`: ID-only links between Vault items.

Credentials remain independent Vault items. A single item can belong to many
projects or none, and changing that item changes the one authoritative record.
Project deletion removes its memberships only. Item deletion removes its
memberships and relationships in the same encrypted commit, but never deletes
other linked items. Archiving retains the project and its memberships.

## Project fields

`Project` has a stable generated `id`, required `name` and icon identifier,
optional description/color/repository and website URLs, favorite/pinned/archived
flags, and creation/update timestamps. URLs must be safe HTTP(S) URLs with no
embedded credentials. Metadata is inside the AES-256-GCM envelope; Turso stores
only that envelope, revision, and timestamps. Offline snapshots and full backup
likewise carry the encrypted envelope.

## Modules and writes

- `src/core/vault/projects/`: project validation, operations, and selectors.
- `src/core/vault/relationships/`: relationship validation, operations, and
  incoming/outgoing queries.
- `src/core/vault/migrations/`: client-side migration after unlock.
- `src/core/vault/controller.ts`: project and relationship operations use the
  same guarded write dependency as item CRUD.

Each mutation is validated and committed once through the active unlocked
session, encrypted, protected by revision compare-and-swap, and checked against
the session generation. No project-specific endpoint, table, or database write
exists. The current offline interface remains unchanged.

## Bounds and activation

Existing limits remain 1,000 items and 2 MiB of serialized plaintext. V3 limits
projects to 250, memberships to 5,000, and item relationships to 5,000; all are
also bounded by the total plaintext limit. `NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE`
and `NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE` default to off. Current V3 writes
advertise protocol 4. Before activation, deploy compatible clients/server and
raise `VAULT_MIN_WRITE_PROTOCOL` to 4, then rebuild with the client flags enabled
and explicitly migrate after unlock. Older protocol 1–3 writes must receive
HTTP 426. A server minimum below 4 also rejects updated-client V3 writes, so
browser flags alone cannot activate them. Release verification uses a disposable
test server; it does not activate production. See [release rollout and rollback](release-v1.1.0.md).

See [relationships](item-relationships.md) and
[migration](project-migration.md).
