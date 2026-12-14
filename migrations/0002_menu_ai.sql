-- No photos or API keys are stored in these tables.
CREATE TABLE IF NOT EXISTS menu_ai_circuit (
  id TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  blocked_until INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS menu_ai_usage (
  id TEXT PRIMARY KEY,
  requests INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
