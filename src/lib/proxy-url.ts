const PROXY_PATH = "/api/proxy";
const SSR_BASE = "https://miraiwatch.invalid";

export function isProxiedUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    return new URL(rawUrl, SSR_BASE).pathname === PROXY_PATH;
  } catch {
    return false;
  }
}

export function buildProxyUrl(rawUrl: string): string {
  if (!rawUrl) return "";
  if (isProxiedUrl(rawUrl)) return rawUrl;
  return `${PROXY_PATH}?url=${encodeURIComponent(rawUrl)}`;
}
