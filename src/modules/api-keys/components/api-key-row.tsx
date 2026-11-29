"use client";

import {
  Star,
  ChevronRight,
} from "lucide-react";

import {
  CopyButton,
} from "@/components/vault/copy-button";

import {
  ProviderIcon,
} from "@/components/vault/provider-icon";

import type {
  ApiKeyItem,
} from "@/core/vault/schema/types";

import {
  providerMark,
} from "../utils/providers";

import {
  apiKeyTitle,
  environmentLabel,
} from "../utils/api-key-display";

import {
  expirationLabel,
  type ExpirationStatus,
} from "../utils/api-key-expiration";

interface Props {
  item: ApiKeyItem;
  status: ExpirationStatus;
  busy: boolean;
  canUse: () => boolean;
  onOpen: () => void;
  onFavorite: () => void;
}

export function ApiKeyRow({
  item,
  status,
  busy,
  canUse,
  onOpen,
  onFavorite,
}: Props) {
  return (
    <article className="password-row">
      <button
        type="button"
        className="password-open"
        aria-label={`Xem chi tiết ${apiKeyTitle(item)}`}
        onClick={onOpen}
      >
        <ProviderIcon
          label={item.provider}
          mark={providerMark(item.provider)}
        />

        <span className="password-info">
          <strong>{apiKeyTitle(item)}</strong>

          <span className="password-subtitle">
            {item.provider}
            {item.project ? ` · ${item.project}` : ""}
          </span>

          <span className="password-meta">
            {environmentLabel(item.environment)} ·{" "}
            {expirationLabel(status)}
          </span>
        </span>

        <ChevronRight size={17} aria-hidden="true" />
      </button>

      <CopyButton
        label="API Key"
        disabled={busy}
        onCopy={async () => {
          if (!canUse()) return false;
          try {
            await navigator.clipboard.writeText(
              item.apiKey,
            );
            return true;
          } catch {
            return false;
          }
        }}
      />

      <button
        type="button"
        className="icon-button"
        aria-label="Yêu thích API Key"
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
