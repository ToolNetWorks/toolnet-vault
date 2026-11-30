export const MAX_ITEMS = 1000;

export const MAX_PROJECTS = 250;

export const MAX_PROJECT_MEMBERSHIPS = 5000;

export const MAX_ITEM_RELATIONSHIPS = 5000;

export const MAX_VAULT_PLAINTEXT_BYTES =
  2 * 1024 * 1024;

export const MAX_ITEM_BYTES = 256 * 1024;

export const MAX_TITLE_BYTES = 200;

export const MAX_PROJECT_DESCRIPTION_BYTES = 8000;

export const MAX_ICON_BYTES = 100;

export const MAX_COLOR_BYTES = 20;

export const MAX_SHORT_TEXT_BYTES = 200;

export const MAX_URL_BYTES = 2048;

export const MAX_ID_BYTES = 100;

export const MAX_SECRET_BYTES = 4096;

export const MAX_KEY_BYTES = 4096;

export const MAX_TOKEN_BYTES = 64 * 1024;

export const MAX_SCOPES_BYTES = 4096;

export const MAX_NOTES_BYTES = 8000;

export const MAX_CONTENT_BYTES = 64 * 1024;

export const MAX_ENV_VALUE_BYTES = 8192;

export const MAX_ENV_FILE_BYTES = 128 * 1024;

export const MAX_TAGS = 20;

export const MAX_TAG_BYTES = 60;

export const MAX_ENV_VARIABLES = 200;

export const MAX_RECOVERY_CODES = 100;

export const MAX_RECOVERY_CODE_BYTES = 512;

export const MAX_CUSTOM_FIELDS = 50;

export const MAX_FOREIGN_ID_BYTES = 100;

export const MAX_DATE_BYTES = 32;

export const MAX_PORT = 65535;

export const MAX_SSH_KEY_BYTES = 16 * 1024;

export const VAULT_LIMITS = {
  maxItems: MAX_ITEMS,
  maxProjects: MAX_PROJECTS,
  maxProjectMemberships: MAX_PROJECT_MEMBERSHIPS,
  maxItemRelationships: MAX_ITEM_RELATIONSHIPS,
  maxVaultPlaintextBytes: MAX_VAULT_PLAINTEXT_BYTES,
  maxItemBytes: MAX_ITEM_BYTES,
  maxCiphertextStringBytes: 4 * 1024 * 1024,
  maxSyncBodyBytes: 4 * 1024 * 1024 + 4096,
  maxBackupBytes: 4 * 1024 * 1024 + 8192,
} as const;
