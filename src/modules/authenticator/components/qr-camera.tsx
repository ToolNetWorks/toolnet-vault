"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import { X } from "lucide-react";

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
          setError("Camera yêu cầu HTTPS.");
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
      } catch {
        if (disposed) return;

        stop();

        setError(
          "Không thể mở camera. Kiểm tra quyền camera hoặc sử dụng ảnh QR.",
        );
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

    void start();

    return () => {
      document.removeEventListener(
        "visibilitychange",
        onVisibility,
      );

      stop();
    };
  }, [onRead, onClose]);

  return (
    <div className="qr-camera">
      <div className="editor-heading">
        <strong>Quét mã QR</strong>

        <button
          type="button"
          className="icon-button"
          aria-label="Đóng camera"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>

      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="qr-video"
      />

      {!ready && !error && (
        <p className="muted">
          Đang mở camera...
        </p>
      )}

      {error ? (
        <p role="alert" className="form-error">
          {error}
        </p>
      ) : (
        <p className="form-help">
          Đưa mã QR vào giữa khung hình.
        </p>
      )}
    </div>
  );
}
