"use client";

import {
  serviceMonogram,
  serviceName,
} from "../utils/password-display";

import type {
  PasswordItem,
} from "@/core/vault/schema/types";

import {
  Star,
  ChevronRight,
} from "lucide-react";

interface Props {
  item: PasswordItem;
  busy: boolean;
  onOpen: () => void;
  onFavorite: () => void;
}

export function PasswordRow({
  item,
  busy,
  onOpen,
  onFavorite,
}: Props) {
  const subtitle =
    item.username || item.email || item.websiteUrl;
  const meta = item.category || item.project;

  return (
    <article className="password-row">
      <button
        type="button"
        className="password-open"
        onClick={onOpen}
        aria-label={`Xem chi tiết ${serviceName(item)}`}
      >
        <span
          className="service-monogram"
          aria-hidden="true"
        >
          {serviceMonogram(item)}
        </span>

        <span className="password-info">
          <strong>{serviceName(item)}</strong>

          <span className="password-subtitle">
            {subtitle || "Không có thông tin đăng nhập"}
          </span>

          {meta && (
            <span className="password-meta">{meta}</span>
          )}
        </span>

        {item.totpId && (
          <span
            className="password-linked"
            aria-label="Có liên kết 2FA"
          >
            2FA
          </span>
        )}

        <ChevronRight size={17} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="icon-button"
        aria-label="Yêu thích mật khẩu"
        aria-pressed={item.favorite}
        disabled={busy}
        onClick={onFavorite}
      >
        <Star
          size={17}
          fill={item.favorite ? "currentColor" : "none"}
        />
      </button>
    </article>
  );
}
