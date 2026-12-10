CREATE TABLE IF NOT EXISTS investigations (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL DEFAULT '',
    classification TEXT NOT NULL DEFAULT 'Unverified',
    kind TEXT NOT NULL DEFAULT 'Message',
    payload_json TEXT NOT NULL,
    inserted_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_investigations_created_at ON investigations(created_at);
CREATE INDEX IF NOT EXISTS idx_investigations_classification ON investigations(classification);
