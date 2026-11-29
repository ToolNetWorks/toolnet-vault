/** Builds a deterministic, path-traversal-free download name. */
export function exportFilename(
  prefix: string,
  extension: string,
  now = Date.now(),
): string {
  const cleanPrefix =
    prefix
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "toolnet-vault";
  const cleanExtension = extension.replace(/[^A-Za-z0-9]/g, "").slice(0, 8) || "txt";
  const date = new Date(now).toISOString().replace(/[:.]/g, "-");
  return `${cleanPrefix}-${date}.${cleanExtension}`;
}
