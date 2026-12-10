export interface UserProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  favorite_genres: string[];
  preferred_audio: "sub" | "dub";
  autoplay_next: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface WatchHistoryRow {
  id: string;
  user_id: string;
  origin: string;
  slug: string;
  uid: string;
  episode_number: string;
  anime_title: string;
  poster: string | null;
  updated_at: string;
}

export type WatchlistStatus =
  | "watching"
  | "completed"
  | "plan_to_watch"
  | "favorites";

export interface WatchlistRow {
  id: string;
  user_id: string;
  anime_id: string;
  slug: string;
  title: string;
  poster: string | null;
  score: string | null;
  format: string | null;
  episodes: number | null;
  status: WatchlistStatus;
  created_at: string;
}
