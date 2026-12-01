"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Smartphone } from "lucide-react";

import type { useVault } from "@/core/vault/use-vault";
import { readOfflineSnapshot } from "@/core/storage/offline-snapshot";
import { analyzeSecurityHealth } from "@/modules/dashboard/utils/security-health";
import { SettingsRow } from "./settings-row";

interface Props {
  vault: ReturnType<typeof useVault>;
  dashboard: ReactNode;
}

export function SecurityHealthSettings({ vault, dashboard }: Props) {
  const [snapshot, setSnapshot] = useState<"unknown" | "missing" | "current" | "stale">("unknown");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void readOfflineSnapshot().then((value) => {
      if (cancelled) return;
      if (!value) {
        setSnapshot("missing");
        return;
      }
      setSnapshot(vault.revision !== null && value.vault.revision < vault.revision ? "stale" : "current");
    }).catch(() => {
      if (!cancelled) setSnapshot("unknown");
    });
    return () => { cancelled = true; };
  }, [vault.revision]);

  if (!vault.data) return <p className="settings-detail-intro">Mở khóa Vault để đánh giá các trạng thái bảo mật cục bộ.</p>;

  const health = analyzeSecurityHealth(vault.data, now);
  const apiKeyWarnings = health.expiredApiKeys.length + health.expiringApiKeys.length;
  const recoveryWarnings = health.lowRecoveryCodes.length + health.exhaustedRecoveryCodes.length;
  const duplicateWarnings = health.duplicatePasswords.length;
  const snapshotLabel = snapshot === "unknown" ? "Không xác định" : snapshot === "missing" ? "Chưa tải" : snapshot === "stale" ? "Có thể lỗi thời" : "Đã tải";

  return (
    <div className="settings-detail-stack">
      <p className="settings-detail-intro">Đánh giá cục bộ trên phiên Vault đã giải mã. Đây là gợi ý, không phải điểm số hay chứng nhận bảo mật.</p>
      <div className="settings-group-surface">
        <SettingsRow icon={vault.quickUnlockReady ? CheckCircle2 : AlertTriangle} label="Quick Unlock" value={vault.quickUnlockReady ? "Đã thiết lập" : "Chưa thiết lập"} />
        <SettingsRow icon={vault.autoLockSeconds <= 900 ? CheckCircle2 : AlertTriangle} label="Tự động khóa" value={vault.autoLockSeconds === 0 ? "Khi rời ứng dụng" : `${vault.autoLockSeconds / 60} phút`} />
        <SettingsRow icon={apiKeyWarnings ? AlertTriangle : CheckCircle2} label="API Keys hết hạn hoặc sắp hết hạn" value={String(apiKeyWarnings)} />
        <SettingsRow icon={recoveryWarnings ? AlertTriangle : CheckCircle2} label="Recovery Codes cần xem lại" value={String(recoveryWarnings)} />
        <SettingsRow icon={duplicateWarnings ? AlertTriangle : CheckCircle2} label="Mật khẩu bị trùng" value={String(duplicateWarnings)} />
        <SettingsRow icon={snapshot === "stale" ? AlertTriangle : snapshot === "unknown" ? HelpCircle : Smartphone} label="Offline snapshot" value={snapshotLabel} />
      </div>
      {dashboard}
      <p className="settings-note-block">Không gửi mật khẩu hoặc token ra dịch vụ kiểm tra bên ngoài. Các heuristic có thể bỏ sót vấn đề hoặc gắn cờ nhầm.</p>
    </div>
  );
}
