export function parseAppUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== "https:" || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash
    ) return null;
    return url;
  } catch {
    return null;
  }
}

export function isAllowedHost(
  headers: Pick<Headers, "get">,
  appUrl: string | undefined,
): boolean {
  const expected = parseAppUrl(appUrl);
  if (!expected) return false;
  return headers.get("host")?.trim().toLowerCase() === expected.host.toLowerCase();
}

export function isAllowedWrite(
  headers: Pick<Headers, "get">,
  appUrl: string | undefined,
): boolean {
  const expected = parseAppUrl(appUrl);
  if (!expected || !isAllowedHost(headers, appUrl)) return false;
  if (headers.get("origin") !== expected.origin) return false;
  const site = headers.get("sec-fetch-site");
  return site === null || site === "same-origin";
}
