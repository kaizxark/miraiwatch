"use client";

import { useEffect } from "react";
import type { AniListMedia } from "@/lib/anime-api";
import { setAnimeDetail } from "@/lib/client-anime-cache";

export default function AnimeDetailHydrator({
  media,
}: {
  media: AniListMedia;
}) {
  useEffect(() => {
    setAnimeDetail(media);
  }, [media]);

  return null;
}
