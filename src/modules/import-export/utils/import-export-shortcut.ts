export type ImportExportMode = "import" | "export";

export interface ImportExportRequest {
  mode: ImportExportMode;
  sequence: number;
}

const listeners = new Set<() => void>();
let request: ImportExportRequest | null = null;

export function subscribeImportExportShortcut(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getImportExportShortcut(): ImportExportRequest | null {
  return request;
}

export function getImportExportShortcutServer(): null {
  return null;
}

export function requestImportExport(mode: ImportExportMode): void {
  request = { mode, sequence: (request?.sequence ?? 0) + 1 };
  listeners.forEach((listener) => listener());
}

export function clearImportExportShortcut(): void {
  if (!request) return;
  request = null;
  listeners.forEach((listener) => listener());
}
