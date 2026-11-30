"use client";

import { ExternalLink } from "lucide-react";
import type { CustomItem } from "@/core/vault/schema/types";
import { useCloseOnBackground } from "@/components/vault/private-item-ui";
import { DetailField, ItemDetail } from "@/components/vault/item-detail";
import { SecretField } from "@/components/vault/secret-field";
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
  useCloseOnBackground(onClose);
  const fields = item.fields.map((field, index) => ({
    ...field,
    id: field.id ?? `legacy-${field.key}`,
    label: field.label ?? field.key,
    order: field.order ?? index,
  })).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return <ItemDetail item={item} busy={busy} canUse={canUse} onClose={onClose} onEdit={onEdit} onDelete={onDelete} onDuplicate={onDuplicate} onFavorite={onFavorite} error={error} metadata={<>{item.notes && <p className="detail-notes">{item.notes}</p>}</>}>
    {item.description && <p className="detail-notes">{item.description}</p>}
    <div className="custom-detail-fields">
      {fields.filter((field) => field.value !== "").map((field) => {
        const id = field.id ?? field.key;
        const sensitive = fieldIsSensitive(field);
        const label = displayFieldLabel(field);
        const url = field.type === "URL" ? safeWebUrl(field.value) : null;
        return sensitive ? <SecretField key={id} label={label} value={field.value} canUse={canUse} multiline
          confirmCopy={() => window.confirm("Sao chép giá trị nhạy cảm vào clipboard? Clipboard có thể được đọc bởi ứng dụng khác.")} />
          : <DetailField key={id} label={label} value={field.value} canUse={canUse}>{url ? <a href={url} target="_blank" rel="noopener noreferrer">{url}<ExternalLink size={14} /></a> : undefined}</DetailField>;
      })}
    </div>
  </ItemDetail>;
}
