"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Smartphone, Trash2, LoaderCircle } from "lucide-react";

import {
  readOfflineSnapshot,
  saveOfflineSnapshot,
  deleteOfflineSnapshot,
} from "@/core/storage/offline-snapshot";
import { readRemoteVault } from "@/core/sync/remote-storage";

interface Props {
  canUse: () => boolean;
  vaultBusy: boolean;
  currentRevision: number | null;
}

interface SnapshotInfo {
  savedAt: number;
  revision: number;
}

async function prepareWorker(): Promise<void> {
  if (!window.isSecureContext || !("serviceWorker" in navigator)) {
    throw new Error("Thiết bị chưa hỗ trợ PWA hoặc chưa sử dụng HTTPS.");
  }
  let timer: number | undefined;
  try {
    await Promise.race([
      (async () => {
        await navigator.serviceWorker.register("/vault-sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
        const registration = await navigator.serviceWorker.ready;
        if (
          !registration.active ||
          new URL(registration.active.scriptURL).pathname !== "/vault-sw.js"
        ) {
          throw new Error("Service Worker chưa hoạt động.");
        }
      })(),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => {
          reject(new Error("Không thể kích hoạt chế độ ngoại tuyến."));
        }, 20000);
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}

export function OfflineControls({ canUse, vaultBusy, currentRevision }: Props) {
  const [snapshot, setSnapshot] = useState<SnapshotInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const running = useRef(false);
  const mounted = useRef(false);
  const vaultRunning = useRef(vaultBusy);

  useEffect(() => {
    vaultRunning.current = vaultBusy;
  }, [vaultBusy]);

  useEffect(() => {
    let cancelled = false;
    mounted.current = true;
    void readOfflineSnapshot()
      .then((value) => {
        if (cancelled || running.current || !value) return;
        setSnapshot({ savedAt: value.savedAt, revision: value.vault.revision });
      })
      .catch(() => {
        if (!cancelled && !running.current) {
          setError("Không thể đọc bản sao ngoại tuyến. Bạn có thể xóa và tải lại bản sao.");
        }
      });
    return () => {
      cancelled = true;
      mounted.current = false;
    };
  }, []);

  function canContinue(): boolean {
    return mounted.current && !vaultRunning.current && canUse();
  }

  async function download() {
    if (running.current || vaultBusy || !canContinue()) return;
    running.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await prepareWorker();
      if (!canContinue()) return;
      const vault = await readRemoteVault();
      if (!vault) throw new Error("Không tìm thấy Vault trên server.");
      if (!canContinue()) return;
      const stored = await saveOfflineSnapshot(vault);
      if (!canContinue()) return;
      setSnapshot({ savedAt: stored.savedAt, revision: stored.vault.revision });
      setMessage("Đã lưu bản sao mã hóa trên thiết bị này.");
    } catch (cause) {
      if (canContinue()) {
        setError(cause instanceof Error ? cause.message : "Không thể tải bản sao.");
      }
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function remove() {
    if (running.current || vaultBusy || !canContinue()) return;
    if (!window.confirm(
      "Xóa bản sao ngoại tuyến khỏi thiết bị này? Dữ liệu Turso không bị ảnh hưởng.",
    )) return;
    if (!canContinue()) return;
    running.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await deleteOfflineSnapshot();
      if (!canContinue()) return;
      setSnapshot(null);
      setMessage("Đã xóa bản sao ngoại tuyến.");
    } catch {
      if (canContinue()) setError("Không thể xóa bản sao.");
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <section className="offline-controls" aria-labelledby="offline-title">
      <div className="offline-heading">
        <Smartphone size={21} aria-hidden="true" />
        <div>
          <h2 id="offline-title">Truy cập ngoại tuyến</h2>
          <p className="muted">Sử dụng OTP ngay cả khi mất Internet.</p>
        </div>
      </div>
      {snapshot ? (
        <div className="offline-details">
          <strong>{currentRevision !== null && snapshot.revision < currentRevision ? "Có thể đã lỗi thời" : "Đã tải xuống"}</strong>
          <small>{new Date(snapshot.savedAt).toLocaleString("vi-VN")}</small>
          <small>Revision {snapshot.revision}</small>
        </div>
      ) : (
        <p className="form-help">Chưa lưu bản sao ngoại tuyến.</p>
      )}
      <div className="offline-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={busy || vaultBusy}
          onClick={() => { void download(); }}
        >
          {busy
            ? <LoaderCircle size={17} className="spin" aria-hidden="true" />
            : <Download size={17} aria-hidden="true" />}
          {snapshot ? "Cập nhật bản sao" : "Tải bản sao"}
        </button>
        {(snapshot || error) && (
          <button
            type="button"
            className="secondary-button"
            disabled={busy || vaultBusy}
            onClick={() => { void remove(); }}
          >
            <Trash2 size={16} aria-hidden="true" />
            Xóa bản sao
          </button>
        )}
      </div>
      <p className="form-help">
        Bản sao ngoại tuyến mã hóa có thể chứa toàn bộ nội dung Vault,
        bao gồm ghi chú bảo mật và Recovery Codes. Giao diện ngoại tuyến
        chỉ hiển thị Authenticator.
      </p>
      <p className="form-help">
        Cập nhật lại bản sao sau khi thêm, chỉnh sửa hoặc xóa tài khoản.
        Khi mất mạng, mở lại ứng dụng để xem và sao chép OTP.
      </p>
      <p className="form-help">
        Trên iPhone/iPad: mở bằng Safari, chọn Chia sẻ → Thêm vào màn hình chính.
        Mở Vault từ màn hình chính, đăng nhập, mở khóa và tải bản sao trên thiết bị.
      </p>
      {message && <p className="form-help" role="status">{message}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}
