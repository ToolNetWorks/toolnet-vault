# Smart Item Linking & Service Groups — TASK 11.3

All eight item details now show related Projects, linked data, and actions to
link existing items, create related data, or share/move the original item.
Opening a linked detail keeps the source available; closing returns to it.
Project navigation uses the existing storage workspace and unlocked session.

## Service identity

`VaultDataV3.relationships` remains the only item relationship source. The V3
payload gains two optional, paired encrypted collections:

```ts
serviceGroups: {
  id: string;
  name: string;
  provider: string;
  projectIds: string[];
  createdAt: number;
  updatedAt: number;
}[];
serviceMemberships: { groupId: string; itemId: string }[];
```

IDs are independent of provider and name. Two Neon databases or GitHub accounts
remain separate groups, including when they have the same display name.
Renaming preserves the ID. A group can serve several Projects; members always
reference original items. The Project service view groups by stable IDs and
shows items without a group separately. Provider metadata never creates groups.

Presets include GitHub, GitLab, Neon, Turso, Aiven, Supabase, Cloudflare, Vercel,
Render, Railway, Northflank, Telegram, OpenAI, Gemini, Hugging Face, VPS, and
Custom Provider. Custom provider names are also accepted.

Manage groups from **Kho lưu trữ → Projects → Project → Nhóm dịch vụ**. Adding
a Project to a group shares all current members with that Project atomically.
Assigning a new member adds the original item to the group's Projects in the
same commit. Removing a member removes only its service membership. Removing
a Project from a group retains that Project's item memberships. Deleting a
group retains items, Projects, and item relationships.
Renaming a group or changing its provider preserves explicit item unlinking;
only newly added Projects receive existing members during a group edit.

## Linking and creation

The existing-item picker searches metadata locally and filters by Project,
provider, type, favorite, and unlinked status. Same-provider metadata ranks
first, followed by shared Projects. Results contain IDs, type, title, provider
names, and Project IDs. Credential fields are excluded from search and results.
Suggestions require explicit confirmation. No AI, external provider APIs, or
automatic item relationships are involved.

Related creation reuses module forms and prefills only the provider where
supported and the selected Project. Secret inputs start empty. The item,
Project memberships, optional service membership, and canonical relationship
are validated and committed together. Choosing a shared group also shares the
new item with its Projects. Canceling or a failed commit creates no orphan.
Authenticator/Recovery use the existing `authenticates`/`recovery_for` directions;
API keys use `token_for`, ENV uses `environment_for`, and other items use
`related_to`.

Password/TOTP/Recovery form links are compatibility projections of canonical
relationships. Saving unchanged legacy selections preserves additional links.
Changing a selection replaces the projected link and preserves other links. Unlinking
never deletes items. Self-links, dangling endpoints, and exact duplicates are
rejected; reversed `related_to` is the same relationship. Different relationship
types between a pair remain available by clearing the unlinked filter.

## Sharing and cleanup

**Thêm liên kết Project** shares an original item. **Di chuyển** adds the target
membership and removes only the selected source membership atomically.
**Gỡ khỏi Project** removes that membership. Explicit duplication creates a new
item ID. Permanent deletion removes the original and cleans its Project,
service, and relationship references.

A service membership remains valid while its item belongs to at least one
Project served by the group. Removing its final shared Project membership
cleans that service membership. Project deletion prunes group Project IDs;
groups with no Projects are removed without deleting credentials. Item/Project
renames preserve all references.

Full encrypted backups retain the entire graph. Selected-item/Project backups
retain relevant groups, restrict group Project IDs to exported Projects, and
include only selected service members and relationship endpoints. Restore
remaps colliding group/Project IDs and item references without merging separate
same-provider groups. The complete merge is validated before saving; existing
item conflict handling protects credentials.

## Encryption and activation

All graph metadata lives inside the existing AES-GCM encrypted payload. Turso
and offline storage receive encrypted envelopes. Linking creates no plaintext
graph in LocalStorage/IndexedDB and puts no secrets in URLs/logs. Writes retain
session generation guards, revision CAS, activity checks, and auto-lock.
Backgrounding closes sensitive details, forms, and pickers.

Both optional collections must appear together, even when empty. Strict TASK
11.2 clients reject the extended shape instead of dropping metadata. Current
ordinary commits also reject dropping an existing service extension.

Production activation is separate. All flags remain off by default; this task
performs no production migration. For an approved rollout:

1. Back up the encrypted Vault and deploy protocol 4 clients/server.
2. Set server `VAULT_MIN_WRITE_PROTOCOL=4` to block protocol 1–3 writes.
3. Build with `NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE=true` and
   `NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE=true` for the approved rollout.
4. Follow the explicit V3 migration procedure if the Vault is still V2.

All updated-client V3 writes advertise protocol 4, including migration, restore,
and rekey. A server minimum below 4 rejects them with HTTP 426; browser flags
alone cannot activate writes. The smart-linking flag also guards extended
payloads during restore/rekey. Disabling it never downgrades data. Public flags
are compiled into the browser bundle and require rebuilding.

## Verification

`tests/smart-linking.test.ts` covers separate accounts, stable identity, sharing,
atomic related creation, legacy links, metadata-only suggestions, transfers,
cleanup, strict validation, protocol/write guards, encryption, backup merge,
and rejected writes. The isolated HTTPS smoke exercises group assignment,
cross-module navigation, related creation, transfers/unlinking, and deletion.
The surrounding workspace smoke checks CAS conflicts and background/auto-lock.
Its activation flags apply only to the disposable test build.
