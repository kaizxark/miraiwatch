CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  anime_key TEXT NOT NULL,
  anime_title TEXT,
  episode_number TEXT NOT NULL DEFAULT '',
  parent_id TEXT,
  user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_avatar TEXT,
  body TEXT NOT NULL,
  likes_count INTEGER NOT NULL DEFAULT 0,
  replies_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_anime_ep_created
  ON comments (anime_key, episode_number, parent_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_comments_anime_created
  ON comments (anime_key, parent_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_comments_parent_created
  ON comments (parent_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_comments_user_recent
  ON comments (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS comment_likes (
  comment_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (comment_id, user_id)
);
