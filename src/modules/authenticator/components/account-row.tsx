"use client";
import { useItemLinks } from "@/components/vault/link-context";

import {
  useEffect,
  useState,
} from "react";

import {
  Star,
  Pencil,
  Trash2,
  ShieldCheck,
  GitBranch,
  Cloud,
  Triangle,
  Mail,
  MoreHorizontal,
} from "lucide-react";
import { PrivateSheet } from "@/components/vault/private-item-ui";

import type {
  AuthenticatorAccount,
} from "../types";

import { generateTotp } from "../totp";

interface Props {
  account: AuthenticatorAccount;
  busy: boolean;
  canUse: () => boolean;
  onEdit: () => void;
  onDelete: () => void;
  onFavorite: (updatedAt: number) => void;
}

function ServiceIcon({ issuer }: { issuer: string }) {
  const name = issuer.toLowerCase();

  if (name.includes("google")) {
    return <span className="google-symbol">G</span>;
  }

  if (name.includes("github")) {
    return <GitBranch size={23} />;
  }

  if (name.includes("cloudflare")) {
    return <Cloud size={23} color="#f48120" />;
  }

  if (name.includes("vercel")) {
    return <Triangle size={22} fill="currentColor" />;
  }

  if (
    name.includes("outlook") ||
    name.includes("microsoft")
  ) {
    return <Mail size={23} />;
  }

  return <ShieldCheck size={23} />;
}

export function AccountRow({
  account,
  busy,
  canUse,
  onEdit,
  onDelete,
  onFavorite,
}: Props) {
  const links = useItemLinks();
  const {
    secret,
    algorithm,
    digits,
    period,
  } = account;

  const [sample, setSample] = useState<{
    code: string;
    step: number;
  } | null>(null);

  const [remaining, setRemaining] = useState(0);
  const [message, setMessage] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let disposed = false;
    let lastStep = -1;

    async function update() {
      if (disposed) return;

      const now = Date.now();

      const seconds = Math.floor(now / 1000);
      const step = Math.floor(seconds / period);

      setRemaining(
        period - (seconds % period),
      );

      if (step === lastStep) return;

      lastStep = step;

      setSample(null);
      setMessage("");

      try {
        const result = await generateTotp(
          {
            secret,
            algorithm,
            digits,
            period,
          },
          now,
        );

        const currentStep = Math.floor(
          Date.now() / 1000 / period,
        );

        if (
          disposed ||
          step !== lastStep ||
          step !== currentStep
        ) {
          return;
        }

        setSample({
          code: result.code,
          step,
        });
      } catch {
        if (!disposed && step === lastStep) {
          setMessage("Không thể tạo OTP");
        }
      }
    }

    const initialTimer = window.setTimeout(
      update,
      0,
    );

    const timer = window.setInterval(
      update,
      250,
    );

    return () => {
      disposed = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [secret, algorithm, digits, period]);

  const code = sample?.code ?? "";

  const half = digits / 2;

  const formatted = code
    ? `${code.slice(0, half)} ${code.slice(half)}`
    : "-".repeat(half) + " " + "-".repeat(half);

  const progress = remaining / period;
  const circumference = 2 * Math.PI * 15;

  async function copyCode() {
    if (!sample || !canUse()) return;

    const step = Math.floor(
      Date.now() / 1000 / period,
    );

    if (step !== sample.step) {
      setMessage("Đang đổi mã OTP");
      return;
    }

    try {
      await navigator.clipboard.writeText(sample.code);

      if (!canUse()) {
        setMessage("");
        return;
      }
      setMessage("Đã sao chép");
    } catch {
      setMessage("Không thể sao chép mã");
    }
  }

  return (
    <article className="otp-row">
      <div className="service-icon">
        <ServiceIcon issuer={account.issuer} />
      </div>

      <div className="otp-info">
        <strong>{account.issuer}</strong>

        <span className="otp-account">
          {account.account}
        </span>

        {account.category && (
          <span className="otp-category">
            {account.category}
          </span>
        )}
      </div>

      <div className="otp-value">
        <button
          type="button"
          className="otp-code"
          disabled={!code}
          aria-label="Sao chép mã OTP"
          onClick={copyCode}
        >
          {formatted}
        </button>

        {message && (
          <small role="status">{message}</small>
        )}
      </div>

      <svg
        viewBox="0 0 40 40"
        className="otp-timer"
        aria-hidden="true"
      >
        <circle
          cx="20"
          cy="20"
          r="15"
          fill="none"
          stroke="var(--border)"
          strokeWidth="2"
        />

        <circle
          cx="20"
          cy="20"
          r="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={
            `${circumference * progress} ${circumference}`
          }
          transform="rotate(-90 20 20)"
        />

        <text
          x="20"
          y="24"
          fill="currentColor"
          fontSize="11"
          textAnchor="middle"
        >
          {remaining || "-"}
        </text>
      </svg>

      <div className="otp-actions"><button type="button" className="icon-button" aria-label={`Tùy chọn ${account.issuer}`} aria-haspopup="dialog" onClick={() => { if (!canUse()) return; if (links?.vault.data?.version === 3) links.open(account.id); else setMenuOpen(true); }}><MoreHorizontal size={20} /></button></div>
      {menuOpen && <PrivateSheet title={account.issuer} onClose={() => setMenuOpen(false)}><div className="otp-menu"><button type="button" className="secondary-button" disabled={busy} aria-pressed={account.favorite} onClick={() => { onFavorite(Date.now()); setMenuOpen(false); }}><Star size={17} />{account.favorite ? "Bỏ yêu thích" : "Thêm yêu thích"}</button>{links?.vault.data?.version === 3 && <button type="button" className="secondary-button" disabled={busy} onClick={() => { setMenuOpen(false); if (canUse()) links.open(account.id); }}><ShieldCheck size={17} />Liên kết mục</button>}<button type="button" className="secondary-button" disabled={busy} onClick={() => { setMenuOpen(false); onEdit(); }}><Pencil size={17} />Chỉnh sửa</button><button type="button" className="danger-button" disabled={busy} onClick={() => { setMenuOpen(false); onDelete(); }}><Trash2 size={17} />Xóa tài khoản</button></div></PrivateSheet>}
    </article>
  );
}
