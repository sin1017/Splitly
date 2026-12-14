PRAGMA foreign_keys = ON;
CREATE TABLE members (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, tagline TEXT NOT NULL, claimed INTEGER NOT NULL DEFAULT 0);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL REFERENCES members(id), expires_at INTEGER NOT NULL);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE activities (id TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, bundle TEXT NOT NULL CHECK(json_valid(bundle)));
CREATE TABLE activity_members (activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE, member_id TEXT NOT NULL REFERENCES members(id), PRIMARY KEY(activity_id, member_id));
CREATE INDEX member_activities ON activity_members(member_id, activity_id);
CREATE TABLE collections (member_id TEXT PRIMARY KEY REFERENCES members(id), revision INTEGER NOT NULL DEFAULT 1, value TEXT NOT NULL CHECK(json_valid(value)));
CREATE TABLE invites (token_hash TEXT PRIMARY KEY, activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE, restaurant_id TEXT, claim_member_id TEXT, expires_at INTEGER NOT NULL, used_by TEXT REFERENCES members(id));
CREATE INDEX invites_expiry ON invites(expires_at);
CREATE TABLE photos (id TEXT PRIMARY KEY, activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE, restaurant_id TEXT NOT NULL, object_key TEXT NOT NULL UNIQUE, content_type TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX restaurant_photos ON photos(restaurant_id);
-- First statement in each atomic batch: a failed CHECK rolls the entire batch back.
CREATE TABLE write_guards (id TEXT PRIMARY KEY, valid INTEGER NOT NULL CHECK(valid = 1));
CREATE TABLE recoveries (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL UNIQUE REFERENCES members(id), expires_at INTEGER NOT NULL);
CREATE TABLE import_receipts (member_id TEXT NOT NULL REFERENCES members(id), source_hash TEXT NOT NULL, imported_at INTEGER NOT NULL, PRIMARY KEY(member_id,source_hash));
CREATE TABLE object_deletions (object_key TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
