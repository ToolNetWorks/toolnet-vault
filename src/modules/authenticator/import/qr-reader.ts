import jsQR from "jsqr";

export function readQrFrame(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  width: number,
  height: number,
  maxSide = 2048,
): string | null {
  if (width < 1 || height < 1) {
    return null;
  }

  const scale = Math.min(
    1,
    maxSide / Math.max(width, height),
  );

  canvas.width = Math.max(
    1,
    Math.floor(width * scale),
  );

  canvas.height = Math.max(
    1,
    Math.floor(height * scale),
  );

  const context = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!context) {
    throw new Error("Canvas unavailable");
  }

  context.drawImage(
    source,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const frame = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height,
  );

  try {
    const result = jsQR(
      frame.data,
      frame.width,
      frame.height,
      {
        inversionAttempts: "attemptBoth",
      },
    );

    return result?.data ?? null;
  } finally {
    frame.data.fill(0);

    context.clearRect(
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }
}

export async function readQrImage(
  file: File,
): Promise<string> {
  if (
    !file.type.startsWith("image/") ||
    file.type === "image/svg+xml" ||
    file.size > 20 * 1024 * 1024
  ) {
    throw new Error(
      "Chọn ảnh QR hợp lệ, tối đa 20 MB.",
    );
  }

  const url = URL.createObjectURL(file);

  const canvas = document.createElement("canvas");

  try {
    const image = await new Promise<HTMLImageElement>(
      (resolve, reject) => {
        const img = new Image();

        img.onload = () => resolve(img);
        img.onerror = () => reject(
          new Error("Không thể đọc ảnh."),
        );

        img.src = url;
      },
    );

    const result = readQrFrame(
      canvas,
      image,
      image.naturalWidth,
      image.naturalHeight,
    );

    if (!result) {
      throw new Error(
        "Không tìm thấy QR trong ảnh.",
      );
    }

    return result;
  } finally {
    URL.revokeObjectURL(url);

    canvas.width = 0;
    canvas.height = 0;
  }
}
