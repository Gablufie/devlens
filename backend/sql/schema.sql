CREATE TABLE IF NOT EXISTS developers (
    github_id BIGINT PRIMARY KEY,
    username TEXT NOT NULL,
    name TEXT,
    avatar_url TEXT,
    bio TEXT,
    public_repos INTEGER NOT NULL DEFAULT 0,
    followers INTEGER NOT NULL DEFAULT 0,
    following INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS developers_username_idx
ON developers (LOWER(username));
