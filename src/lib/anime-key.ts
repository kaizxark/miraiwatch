export function getCanonicalAnimeKey({
  slug,
  anilistId,
  origin,
}: {
  slug?: string | null;
  anilistId?: number | null;
  origin?: string | null;
}): string {
  if (typeof anilistId === "number" && Number.isFinite(anilistId) && anilistId > 0) {
    return `id-${anilistId}`;
  }

  const trimmedSlug = typeof slug === "string" ? slug.trim() : "";
  if (trimmedSlug.startsWith("id-")) {
    const id = Number(trimmedSlug.slice(3));
    if (Number.isFinite(id) && id > 0) {
      return `id-${id}`;
    }
  }

  const trimmedOrigin = typeof origin === "string" ? origin.trim() : "";
  if (trimmedOrigin.startsWith("zoko:")) {
    const parts = trimmedOrigin.split(":");
    const mappedAnilist = Number(parts[2] || 0);
    if (Number.isFinite(mappedAnilist) && mappedAnilist > 0) {
      return `id-${mappedAnilist}`;
    }
    if (parts[1]) {
      return `zoko-${parts[1]}`;
    }
  }

  if (trimmedSlug) {
    return trimmedSlug.toLowerCase();
  }
  if (trimmedOrigin) {
    return trimmedOrigin;
  }
  return "general";
}
