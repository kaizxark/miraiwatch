const PROXY_PATH = "/api/proxy";
const SSR_BASE = "https://miraiwatch.invalid";
const EXTERNAL_PROXY_BASE = (
  process.env.NEXT_PUBLIC_HLS_PROXY_URL || ""
).replace(/\/+$/, "");

export function getProxyBaseUrl(): string {
  return EXTERNAL_PROXY_BASE || PROXY_PATH;
}

export function isProxiedUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl, SSR_BASE);
    if (parsed.pathname === PROXY_PATH) return true;
    if (EXTERNAL_PROXY_BASE) {
      const worker = new URL(EXTERNAL_PROXY_BASE);
      if (parsed.origin === worker.origin) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function unwrapProxiedTarget(rawUrl: string): string {
  if (!rawUrl) return "";
  try {
    const parsed = new URL(rawUrl, SSR_BASE);
    if (isProxiedUrl(rawUrl)) {
      return parsed.searchParams.get("url") || rawUrl;
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export function buildProxyUrl(
  targetUrl: string,
  opts?: { ref?: string | null; sig?: string | null }
): string {
  if (!targetUrl) return "";
  if (isProxiedUrl(targetUrl) && !opts?.sig && !opts?.ref) {
    return targetUrl;
  }
  const base = getProxyBaseUrl();
  const params = new URLSearchParams({ url: targetUrl });
  if (opts?.ref) params.set("ref", opts.ref);
  if (opts?.sig) params.set("sig", opts.sig);
  return `${base}?${params.toString()}`;
}
