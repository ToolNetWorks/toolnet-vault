"use client";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, useSyncExternalStore, type Ref } from "react";
import { Check, Copy } from "lucide-react";
import { useItemLinks } from "@/components/vault/link-context";
import type { AuthenticatorAccount } from "../types";
import { generateTotp } from "../totp";
import { copyCurrentOtp } from "../utils/copy-otp";
import { formatOtp, otpStep } from "../utils/presentation";
import { getOtpClock, getServerOtpClock, subscribeOtpClock } from "../utils/otp-clock";

export interface OtpDisplayHandle { copy: () => void }
export function OtpDisplay({ account, canUse, large = false, copyLabel = false, ref }: { account: AuthenticatorAccount; canUse: () => boolean; large?: boolean; copyLabel?: boolean; ref?: Ref<OtpDisplayHandle> }) {
  const context = useItemLinks();
  const generation = context?.vault.getSessionGeneration;
  const now = useSyncExternalStore(subscribeOtpClock, getOtpClock, getServerOtpClock);
  const step = now ? otpStep(now, account.period) : -1;
  const [sample, setSample] = useState<{ code: string; step: number; key: string } | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; at: number; ok: boolean } | null>(null);
  const alive = useRef(false);
  const copying = useRef(false);
  const { secret, algorithm, digits, period } = account;
  const sampleKey = useMemo(() => {
    let hash = 2166136261;
    for (let index = 0; index < secret.length; index++) hash = Math.imul(hash ^ secret.charCodeAt(index), 16777619);
    return `${hash.toString(36)}:${algorithm}:${digits}:${period}`;
  }, [secret, algorithm, digits, period]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    let disposed = false;
    if (step < 0 || !canUse()) return;
    const session = generation?.() ?? 0;
    void generateTotp({ secret, algorithm, digits, period }, Date.now()).then((result) => {
      if (!disposed && canUse() && session === (generation?.() ?? 0) && step === otpStep(Date.now(), period)) setSample({ code: result.code, step, key: sampleKey });
    }).catch(() => { if (!disposed) setSample(null); });
    return () => { disposed = true; };
  }, [step, sampleKey, secret, algorithm, digits, period, canUse, generation]);
  const code = step >= 0 && sample?.step === step && sample.key === sampleKey ? sample.code : "";
  const remaining = now ? period - Math.floor(now / 1000) % period : period;
  const progress = now ? (period * 1000 - now % (period * 1000)) / (period * 1000) : 1;
  const message = feedback && now - feedback.at < 2200 ? feedback : null;
  async function copy() {
    if (copying.current || !canUse()) return;
    copying.current = true;
    try {
      const result = await copyCurrentOtp(account, { canUse, generation: generation ?? (() => 0), sample: code ? { code, step } : undefined });
      if (alive.current && canUse() && result !== "locked") setFeedback({ text: result === "copied" ? "Đã sao chép" : result === "clipboard-error" ? "Không thể truy cập bảng nhớ tạm." : "Mã vừa đổi. Vui lòng thử lại.", ok: result === "copied", at: Date.now() });
    } catch { if (alive.current && canUse()) setFeedback({ text: "Không thể tạo mã xác thực.", ok: false, at: Date.now() }); }
    finally { copying.current = false; }
  }
  useImperativeHandle(ref, () => ({ copy: () => { void copy(); } }));
  return <div className={`auth-otp${large ? " auth-otp-large" : ""}`}>
    <button type="button" className="otp-code" aria-label={`Sao chép mã OTP ${account.issuer}`} disabled={!code} onClick={() => void copy()}><span aria-hidden="true">{formatOtp(code, digits)}</span><span className="sr-only">{code ? "Chạm để sao chép mã xác thực" : "Đang tạo mã xác thực"}</span></button>
    <svg viewBox="0 0 40 40" className={`auth-countdown${remaining <= Math.min(5, period / 5) ? " auth-countdown-low" : ""}`} aria-hidden="true"><circle cx="20" cy="20" r="16" className="auth-ring-track" /><circle cx="20" cy="20" r="16" className="auth-ring-progress" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - progress * 100} transform="rotate(-90 20 20)" /><text x="20" y="24" textAnchor="middle">{remaining}</text></svg>
    {copyLabel && <button type="button" className="secondary-button auth-copy-button" disabled={!code} onClick={() => void copy()}>{message?.ok ? <Check size={17} /> : <Copy size={17} />}{message?.ok ? "Đã sao chép" : "Sao chép mã"}</button>}
    <span className={`auth-copy-feedback${message && !message.ok ? " auth-copy-error" : ""}`} role="status" aria-live="polite">{message?.text ?? ""}</span>
  </div>;
}
