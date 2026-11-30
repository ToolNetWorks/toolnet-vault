export function validateExportFilename(filename: string, extension: "txt" | "md"): string {
  if (!filename || filename.length > 180 || filename.includes("..") ||
      /[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]/.test(filename) ||
      filename !== filename.trim() || !filename.endsWith(`.${extension}`) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(filename)) {
    throw new Error("Tên file không hợp lệ. Chỉ nhập tên file, không nhập đường dẫn.");
  }
  return filename;
}

export async function copyPlaintext(content: string, canUse: () => boolean, confirm: () => boolean): Promise<boolean> {
  if (!canUse() || !confirm() || !canUse()) return false;
  await navigator.clipboard.writeText(content);
  return canUse();
}

export function downloadPlaintext(content: string, filename: string, extension: "txt" | "md", canUse: () => boolean, confirm: () => boolean): boolean {
  if (!canUse()) return false;
  validateExportFilename(filename, extension);
  if (!confirm() || !canUse()) return false;
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return true;
}
