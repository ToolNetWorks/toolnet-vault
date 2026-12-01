"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import { Camera } from "lucide-react";

import {
  readQrFrame,
} from "../import/qr-reader";

interface Props {
  onRead: (value: string) => void;
  onClose: () => void;
}

export function QrCamera({
  onRead,
  onClose,
}: Props) {
  const videoRef =
    useRef<HTMLVideoElement>(null);

  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | null = null;
    let timer: number | undefined;

    const video = videoRef.current;

    const canvas = document.createElement("canvas");

    function stop() {
      disposed = true;

      if (timer !== undefined) {
        window.clearInterval(timer);
      }

      stream?.getTracks().forEach(
        (track) => track.stop(),
      );

      if (video) {
        video.srcObject = null;
      }

      canvas.width = 0;
      canvas.height = 0;
    }

    async function start() {
      if (
        !window.isSecureContext ||
        !navigator.mediaDevices?.getUserMedia ||
        !video
      ) {
        if (!disposed) {
          setError(!window.isSecureContext ? "Camera yêu cầu kết nối HTTPS an toàn." : "Thiết bị hoặc trình duyệt này không có camera khả dụng.");
        }

        return;
      }

      try {
        const camera =
          await navigator.mediaDevices.getUserMedia({
            audio: false,

            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          });

        if (disposed) {
          camera.getTracks().forEach(
            (track) => track.stop(),
          );

          return;
        }

        stream = camera;
        video.srcObject = stream;

        await video.play();

        if (disposed) return;

        setReady(true);

        timer = window.setInterval(() => {
          if (
            disposed ||
            video.readyState < 2
          ) {
            return;
          }

          try {
            const result = readQrFrame(
              canvas,
              video,
              video.videoWidth,
              video.videoHeight,
              1280,
            );

            if (!result) return;

            stop();

            onRead(result);
          } catch {
            stop();

            setError(
              "Không thể đọc hình ảnh camera.",
            );
          }
        }, 350);
      } catch (cause) {
        if (disposed) return;

        stop();

        setError(cause instanceof DOMException && (cause.name === "NotAllowedError" || cause.name === "SecurityError") ? "Chưa được cấp quyền camera. Cho phép camera trong cài đặt trình duyệt hoặc chọn ảnh QR." : cause instanceof DOMException && (cause.name === "NotFoundError" || cause.name === "NotReadableError") ? "Camera không khả dụng hoặc đang được ứng dụng khác sử dụng. Bạn có thể chọn ảnh QR." : "Không thể mở camera. Hãy chọn ảnh QR hoặc nhập khóa thủ công.");
      }
    }

    function onVisibility() {
      if (document.hidden) {
        stop();
        onClose();
      }
    }

    document.addEventListener(
      "visibilitychange",
      onVisibility,
    );
    window.addEventListener("pagehide", stop);

    void start();

    return () => {
      document.removeEventListener(
        "visibilitychange",
        onVisibility,
      );
      window.removeEventListener("pagehide", stop);

      stop();
    };
  }, [onRead, onClose]);

  return (
    <div className="auth-qr-camera">
      <div className="auth-camera-preview">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="qr-video"
      />
      <div className="auth-scan-frame" aria-hidden="true"><span /><span /><span /><span /></div>
      {!ready && <div className="auth-camera-placeholder"><Camera size={30} strokeWidth={1.3} /><span>{error ? "Camera chưa sẵn sàng" : "Đang mở camera…"}</span></div>}
      </div>

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : (
        <p className="form-help">
          Đưa mã QR vào khung. Bạn sẽ xem trước và xác nhận trước khi lưu.
        </p>
      )}
    </div>
  );
}
