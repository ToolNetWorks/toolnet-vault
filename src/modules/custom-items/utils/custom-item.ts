import { randomBytes } from "@/core/crypto/random";
import type { CustomField, CustomFieldType, CustomItem } from "@/core/vault/schema/types";

export type CustomItemInput = Omit<CustomItem, "id" | "createdAt" | "updatedAt">;

export const CUSTOM_FIELD_TYPES: readonly { value: CustomFieldType; label: string }[] = [
  { value: "text", label: "Văn bản" },
  { value: "secret", label: "Secret" },
  { value: "password", label: "Mật khẩu" },
  { value: "URL", label: "URL an toàn" },
  { value: "email", label: "Email" },
  { value: "number", label: "Số" },
  { value: "multiline", label: "Văn bản nhiều dòng" },
  { value: "date", label: "Ngày" },
  { value: "boolean", label: "Boolean" },
  { value: "code", label: "Code" },
];

export const CUSTOM_CATEGORIES = ["Tài khoản", "API", "Hạ tầng", "Thiết bị", "Cá nhân", "Khác"] as const;

export interface CustomTemplate {
  id: string;
  label: string;
  fields: readonly { key: string; label: string; type: CustomFieldType; sensitive?: boolean }[];
}

export const CUSTOM_TEMPLATES: readonly CustomTemplate[] = [
  { id: "login", label: "Tài khoản đăng nhập", fields: [
    { key: "username", label: "Username", type: "text" },
    { key: "password", label: "Password", type: "password", sensitive: true },
    { key: "website", label: "Website", type: "URL" },
  ] },
  { id: "api", label: "API credential", fields: [
    { key: "api_key", label: "API key", type: "secret", sensitive: true },
    { key: "endpoint", label: "Endpoint", type: "URL" },
    { key: "scope", label: "Scope", type: "text" },
  ] },
  { id: "server", label: "Máy chủ", fields: [
    { key: "host", label: "Host", type: "text" },
    { key: "port", label: "Port", type: "number" },
    { key: "username", label: "Username", type: "text" },
    { key: "private_key", label: "Private key", type: "code", sensitive: true },
  ] },
];

export function newCustomFieldId(): string {
  const bytes = randomBytes(12);
  try {
    return `field-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  } finally {
    bytes.fill(0);
  }
}

export function newCustomField(overrides: Partial<CustomField> = {}): CustomField {
  const type = overrides.type ?? "text";
  return {
    id: overrides.id ?? newCustomFieldId(),
    key: overrides.key ?? "field",
    label: overrides.label ?? "Trường mới",
    type,
    value: overrides.value ?? "",
    revealed: overrides.revealed ?? false,
    sensitive: overrides.sensitive ?? (type === "secret" || type === "password"),
    order: overrides.order ?? 0,
  };
}

export function displayFieldLabel(field: CustomField): string {
  return field.label?.trim() || field.key;
}

export function fieldIsSensitive(field: CustomField): boolean {
  return field.type === "secret" || field.type === "password" || field.sensitive === true;
}

export function normalizeCustomFields(fields: CustomField[]): CustomField[] {
  return fields.map((field, index) => ({
    ...field,
    id: field.id ?? newCustomFieldId(),
    label: field.label ?? field.key,
    sensitive: field.sensitive ?? (field.type === "secret" || field.type === "password"),
    order: field.order ?? index,
  }));
}

export function toCustomInput(item: CustomItem): CustomItemInput {
  return {
    type: "custom",
    title: item.title,
    category: item.category,
    project: item.project,
    tags: [...item.tags],
    favorite: item.favorite,
    fields: normalizeCustomFields(item.fields),
    notes: item.notes,
    description: item.description,
    templateId: item.templateId,
  };
}

export function duplicateCustomInput(item: CustomItem): CustomItemInput {
  return {
    ...toCustomInput(item),
    fields: normalizeCustomFields(item.fields).map((field, index) => ({ ...field, id: newCustomFieldId(), order: index, revealed: false })),
  };
}

export function templateFields(template: CustomTemplate): CustomField[] {
  return template.fields.map((field, index) => newCustomField({ ...field, order: index }));
}

export function customFieldTypeLabel(type: CustomFieldType): string {
  return CUSTOM_FIELD_TYPES.find((entry) => entry.value === type)?.label ?? type;
}
