import { createClient } from "@/lib/supabase/client";
import type { WatchHistoryRow } from "@/lib/supabase/types";

export interface HistoryItem {
  slug: string;
  origin: string;
  uid: string;
  episodeNumber: string;
  animeTitle: string;
  poster?: string;
  updatedAt: number;
}

const LOCAL_KEY = "kunai_history";

export function readLocalHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeLocalHistoryEntry(entry: HistoryItem): HistoryItem[] {
  const list = readLocalHistory().filter((item) => item.origin !== entry.origin);
  const next = [entry, ...list].slice(0, 12);
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export async function recordWatchHistory(entry: HistoryItem): Promise<void> {
  writeLocalHistoryEntry(entry);

  const supabase = createClient();
  if (!supabase) return;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("watch_history").upsert(
    {
      user_id: user.id,
      origin: entry.origin,
      slug: entry.slug,
      uid: entry.uid,
      episode_number: entry.episodeNumber,
      anime_title: entry.animeTitle,
      poster: entry.poster ?? null,
      updated_at: new Date(entry.updatedAt).toISOString(),
    },
    { onConflict: "user_id,origin" }
  );
}

export async function fetchWatchHistory(limit = 12): Promise<HistoryItem[]> {
  const local = readLocalHistory();
  const supabase = createClient();
  if (!supabase) return local.slice(0, limit);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return local.slice(0, limit);

  const { data, error } = await supabase
    .from("watch_history")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error || !data) return local.slice(0, limit);

  return (data as WatchHistoryRow[]).map((row) => ({
    slug: row.slug,
    origin: row.origin,
    uid: row.uid,
    episodeNumber: row.episode_number,
    animeTitle: row.anime_title,
    poster: row.poster ?? undefined,
    updatedAt: new Date(row.updated_at).getTime(),
  }));
}

export async function syncLocalHistoryToSupabase(userId: string): Promise<void> {
  const local = readLocalHistory();
  if (local.length === 0) return;

  const supabase = createClient();
  if (!supabase) return;

  const rows = local.map((item) => ({
    user_id: userId,
    origin: item.origin,
    slug: item.slug,
    uid: item.uid,
    episode_number: item.episodeNumber,
    anime_title: item.animeTitle,
    poster: item.poster ?? null,
    updated_at: new Date(item.updatedAt || Date.now()).toISOString(),
  }));

  await supabase
    .from("watch_history")
    .upsert(rows, { onConflict: "user_id,origin", ignoreDuplicates: true });
}
