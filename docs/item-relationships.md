# Item Relationships

Schema V3 stores relationships once, as directed, ID-only records:

```ts
{ sourceId, targetId, type }
```

Supported types are `related_to`, `authenticates`, `recovery_for`,
`credential_for`, `token_for`, `environment_for`, `hosted_on`, `database_for`,
and `depends_on`. No secret, title, project name, or URL is copied into a
relationship. Type plus source/target IDs distinguish relationship records.

Self-links, duplicate directed links, unknown types, missing IDs, and dangling
references are rejected by validation. `getRelatedItems()` and
`getRelatedItemRecords()` query both outgoing and incoming edges, enabling a
future bidirectional UI without storing reciprocal records. Deleting an item
removes its incident relationships atomically; linked credentials are otherwise
independent and are never cascade-deleted.

## Existing links

The V2 `PasswordItem.totpId` link migrates to an `authenticates` edge from TOTP
to Password. Recovery `passwordId` and `totpId` links migrate to
`recovery_for` edges from Recovery Codes to their targets. V3 does not persist
these legacy foreign-key fields. Existing item views can derive the legacy link
shape from relationship records for compatibility; mutations translate those
fields back into the authoritative relationship collection in the same commit.

Migration rejects dangling V2 links rather than silently ignoring them. No
secrets are duplicated, and removing a relationship does not delete either item.
