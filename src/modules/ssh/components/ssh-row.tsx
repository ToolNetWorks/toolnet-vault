"use client";

import {
  ChevronRight,
  Star,
} from "lucide-react";

import {
  CopyButton,
} from "@/components/vault/copy-button";

import {
  ProviderIcon,
} from "@/components/vault/provider-icon";

import type {
  SshItem,
} from "@/core/vault/schema/types";

import {
  authMethodLabel,
  sshTitle,
} from "../utils/ssh-display";

import {
  providerMark,
} from "../utils/ssh-providers";

import {
  renewalLabel,
  type RenewalStatus,
} from "../utils/ssh-renewal";

interface Props {
  item: SshItem;
  status: RenewalStatus;
  showHost: boolean;
  busy: boolean;
  canUse: () => boolean;
  onOpen: () => void;
  onFavorite: () => void;
}

export function SshRow({
  item,
  status,
  showHost,
  busy,
  canUse,
  onOpen,
  onFavorite,
}: Props) {
  const address = showHost
    ? item.host || item.ipv4 || item.ipv6 || ""
    : "";

  return (
    <article className="password-row">
      <button
        type="button"
        className="password-open"
        aria-label={`Xem chi tiết ${sshTitle(item)}`}
        onClick={onOpen}
      >
        <ProviderIcon
          label={item.provider || item.operatingSystem || "Server"}
          mark={providerMark(
            item.provider ||
              item.operatingSystem ||
              "Server",
          )}
        />

        <span className="password-info">
          <strong>{sshTitle(item)}</strong>

          <span className="password-subtitle">
            {item.provider || "Không rõ provider"}
            {item.region ? ` · ${item.region}` : ""}
          </span>

          <span className="password-meta">
            {item.operatingSystem || "OS chưa rõ"} ·{" "}
            {authMethodLabel(item.authMethod)} ·{" "}
            {renewalLabel(status)}
            {address ? ` · ${address}` : ""}
          </span>
        </span>

        <ChevronRight size={17} aria-hidden="true" />
      </button>

      <CopyButton
        label="Địa chỉ máy chủ"
        disabled={busy}
        onCopy={async () => {
          if (!canUse()) return false;
          try {
            await navigator.clipboard.writeText(
              `${item.host}${item.port !== 22 ? `:${item.port}` : ""}`,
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
        aria-label="Yêu thích VPS"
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
