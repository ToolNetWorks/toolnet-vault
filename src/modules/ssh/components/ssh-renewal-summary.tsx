"use client";

import type {
  SshItem,
} from "@/core/vault/schema/types";

import {
  costByProject,
  costByProvider,
  formatCost,
  totalByCurrency,
} from "../utils/ssh-cost";

import {
  renewalLabel,
  renewalStatus,
  type RenewalStatus,
} from "../utils/ssh-renewal";

const STATUSES: readonly RenewalStatus[] = [
  "expired",
  "expiring-24h",
  "expiring-7",
  "expiring-30",
  "valid",
  "none",
];

interface Props {
  items: SshItem[];
  now: number;
}

export function SshRenewalSummary({
  items,
  now,
}: Props) {
  const counts = new Map<
    RenewalStatus,
    number
  >();

  for (const item of items) {
    const status = renewalStatus(
      item.nextRenewalAt || item.expiresAt || "",
      now,
    );
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }

  const totals = totalByCurrency(items);
  const providers = costByProvider(items);
  const projects = costByProject(items);

  return (
    <section className="ssh-summary">
      <div className="ssh-summary-row">
        {STATUSES.map((status) => (
          <span
            className="ssh-status-pill"
            key={status}
          >
            {renewalLabel(status)}: {counts.get(status) ?? 0}
          </span>
        ))}
      </div>

      <div className="ssh-summary-row">
        <span className="ssh-summary-label">
          Tổng chi phí/month theo tiền tệ
        </span>
        {totals.length
          ? totals.map((group) => (
              <span
                className="ssh-status-pill"
                key={group.currency}
              >
                {group.currency}: {formatCost(group.total, group.currency)}
              </span>
            ))
          : <span className="muted">Chưa có giá thuê</span>}
      </div>

      {providers.length > 0 && (
        <div className="ssh-summary-row">
          <span className="ssh-summary-label">
            Theo provider
          </span>
          {providers.map((group) => (
            <span
              className="ssh-status-pill"
              key={`${group.key}-${group.currency}`}
            >
              {group.key} · {group.currency}: {formatCost(group.total, group.currency)}
            </span>
          ))}
        </div>
      )}

      {projects.length > 0 && (
        <div className="ssh-summary-row">
          <span className="ssh-summary-label">
            Theo project
          </span>
          {projects.map((group) => (
            <span
              className="ssh-status-pill"
              key={`${group.key}-${group.currency}`}
            >
              {group.key} · {group.currency}: {formatCost(group.total, group.currency)}
            </span>
          ))}
        </div>
      )}

      <p className="form-help">
        Chu kỳ Custom không được quy đổi. Các tiền tệ khác
        nhau không được cộng chung; đây chỉ là dữ liệu người
        dùng nhập, không gọi API tỷ giá.
      </p>
    </section>
  );
}
