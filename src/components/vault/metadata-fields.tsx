"use client";

import type { VaultItemMetadata } from "@/core/vault/schema/types";
import { ProjectField } from "./project-form-context";

type Metadata = Pick<VaultItemMetadata, "title" | "category" | "project" | "tags" | "favorite">;

export function MetadataFields({ prefix, value, categories, canUse = () => true, onChange, advancedOnly = false, hideFavorite = false }: { prefix: string; value: Metadata; categories: readonly string[]; canUse?: () => boolean; onChange: (patch: Partial<Metadata>) => void; advancedOnly?: boolean; hideFavorite?: boolean }) {
  const change = (patch: Partial<Metadata>) => { if (canUse()) onChange(patch); };
  return <>
    {!advancedOnly && <><label htmlFor={`${prefix}-title`}>Tiêu đề</label>
    <input id={`${prefix}-title`} value={value.title} required maxLength={200} onChange={(e) => change({ title: e.target.value })} /></>}
    <label htmlFor={`${prefix}-category`}>Danh mục (có thể nhập mới)</label>
    <input id={`${prefix}-category`} list={`${prefix}-categories`} value={value.category} onChange={(e) => change({ category: e.target.value })} />
    <datalist id={`${prefix}-categories`}>{categories.map((category) => <option key={category} value={category} />)}</datalist>
    {!advancedOnly && <ProjectField id={`${prefix}-project`} value={value.project} onChange={(project) => change({ project })} />}
    <label htmlFor={`${prefix}-tags`}>Tags (phân cách bằng dấu phẩy)</label>
    <input id={`${prefix}-tags`} value={value.tags.join(",")} onChange={(e) => change({ tags: e.target.value.split(",") })} />
    {!hideFavorite && <label className="password-check"><input type="checkbox" checked={value.favorite} onChange={(e) => change({ favorite: e.target.checked })} />Yêu thích</label>}
  </>;
}

export function cleanTags(tags: string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];
}
