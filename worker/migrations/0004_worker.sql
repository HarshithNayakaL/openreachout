-- Cloudflare Worker additions: persistent sessions, a shared login rate-limit window,
-- and the single settings row the local server creates at startup.
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY,
 created_at BIGINT NOT NULL,
 expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS login_window (
 id TEXT PRIMARY KEY,
 window_start BIGINT NOT NULL,
 attempts BIGINT NOT NULL
);
INSERT INTO settings(id,budget_micro) VALUES('local',1000000) ON CONFLICT DO NOTHING;
