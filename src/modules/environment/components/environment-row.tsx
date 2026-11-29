"use client";

import {
  ChevronRight,
  Star,
} from "lucide-react";

import {
  ProviderIcon,
} from "@/components/vault/provider-icon";

import type {
  EnvironmentItem,
} from "@/core/vault/schema/types";

import {
  environmentLabel,
  environmentTitle,
  formatTimestamp,
} from "../utils/env-display";

import {
  parseEnv,
} from "../utils/env-parser";

interface Props {
  item: EnvironmentItem;
  busy: boolean;
  onOpen: () => void;
  onFavorite: () => void;
}

export function EnvironmentRow({
  item,
  busy,
  onOpen,
  onFavorite,
}: Props) {
  const count = parseEnv(
    item.rawContent,
  ).variables.length;

  return (
    <article className="password-row">
      <button
        type="button"
        className="password-open"
        aria-label={`Xem chi tiết ${environmentTitle(item)}`}
        onClick={onOpen}
      >
        <ProviderIcon
          label={item.projectName}
          mark="ENV"
        />

        <span className="password-info">
          <strong>{environmentTitle(item)}</strong>

          <span className="password-subtitle">
            {item.projectName}
            {item.serviceName
              ? ` · ${item.serviceName}`
              : ""}
          </span>

          <span className="password-meta">
            {item.filename} · {environmentLabel(item.environment)} ·{" "}
            {count} biến ·{" "}
            {formatTimestamp(item.updatedAt)}
          </span>
        </span>

        <ChevronRight size={17} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="icon-button"
        aria-label="Yêu thích ENV"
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
