CREATE TABLE IF NOT EXISTS encrypted_vaults (
    id TEXT PRIMARY KEY NOT NULL,

    envelope TEXT NOT NULL
        CHECK (length(envelope) <= 4200000),

    revision INTEGER NOT NULL DEFAULT 1
        CHECK (
            revision >= 1
            AND revision <= 9007199254740991
        ),

    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
