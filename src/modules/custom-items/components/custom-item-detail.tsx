"use client";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";

import { useState } from "react";
import { Check, Copy, ExternalLink, Eye, EyeOff } from "lucide-react";
import type { CustomItem } from "@/core/vault/schema/types";
import { DetailMetadata, DeleteConfirmation, PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { SECRET_MASK } from "@/components/vault/secret-field";
import { safeWebUrl } from "@/modules/passwords/utils/password-display";
import { displayFieldLabel, fieldIsSensitive } from "../utils/custom-item";

interface Props {
  item: CustomItem;
  busy: boolean;
  canUse: () => boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onFavorite: () => void;
  error?: string;
}

export function CustomItemDetail({ item, busy, canUse, onClose, onEdit, onDelete, onDuplicate, onFavorite, error }: Props) {
  const [visible, setVisible] = useState<Set<string>>(() => new Set());
  const [copied, setCopied] = useState<string | null>(null);
  useCloseOnBackground(onClose);
  const fields = item.fields.map((field, index) => ({
    ...field,
    id: field.id ?? `legacy-${field.key}`,
    label: field.label ?? field.key,
    order: field.order ?? index,
  })).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  async function copy(id: string, value: string, sensitive: boolean): Promise<void> {
    if (!navigator.clipboard || !canUse()) return;
    if (sensitive && !window.confirm("Sao chép giá trị nhạy cảm vào clipboard? Clipboard có thể được đọc bởi ứng dụng khác.")) return;
    if (!canUse()) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
    } catch {
      setCopied(null);
    }
  }

  return <PrivateSheet title={item.title} onClose={onClose} error={error}>
    <div className="detail-actions">
      <button type="button" className="secondary-button" disabled={busy} onClick={() => { if (canUse()) onEdit(); }}>Chỉnh sửa</button>
      <button type="button" className="secondary-button" disabled={busy} onClick={onDuplicate}>Nhân bản</button>
      <button type="button" className="secondary-button" disabled={busy} aria-pressed={item.favorite} onClick={onFavorite}>Yêu thích</button>
      <DeleteConfirmation busy={busy} canUse={canUse} onDelete={onDelete} />
    </div>
    <DetailMetadata item={item} />
    {item.description && <p className="detail-notes">{item.description}</p>}
    <div className="custom-detail-fields">
      {fields.map((field) => {
        const id = field.id ?? field.key;
        const sensitive = fieldIsSensitive(field);
        const masked = sensitive && !visible.has(id);
        const url = field.type === "URL" && !masked ? safeWebUrl(field.value) : null;
        return <div className="detail-field" key={id}>
          <span>{displayFieldLabel(field)} <small>({field.type})</small></span>
          <div>
            {masked ? <code>{SECRET_MASK}</code> : url
              ? <a href={url} target="_blank" rel="noopener noreferrer">{url}<ExternalLink size={14} /></a>
              : <code className={field.type === "code" || field.type === "multiline" ? "detail-pre" : undefined}>{field.value || "—"}</code>}
            {sensitive && <button type="button" className="icon-button" disabled={busy} aria-label={masked ? "Hiện trường" : "Ẩn trường"} onClick={() => { if (canUse()) setVisible((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }}>{masked ? <Eye size={15} /> : <EyeOff size={15} />}</button>}
            {field.value && <button type="button" className="icon-button" disabled={busy} aria-label={`Sao chép ${displayFieldLabel(field)}`} onClick={() => void copy(id, field.value, sensitive)}>{copied === id ? <Check size={15} /> : <Copy size={15} />}</button>}
          </div>
        </div>;
      })}
    </div>
    {item.notes && <><h3>Ghi chú</h3><p className="detail-notes">{item.notes}</p></>}
    <LinkedItemsPanel itemId={item.id} />
  </PrivateSheet>;
}
