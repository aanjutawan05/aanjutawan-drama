DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  price_idr INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  starts_at INTEGER,
  expires_at INTEGER,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE favorites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  drama_id TEXT NOT NULL,
  title TEXT NOT NULL,
  cover TEXT,
  rating REAL,
  episodes INTEGER,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX favorites_provider_drama ON favorites (provider, drama_id);
--> statement-breakpoint
CREATE TABLE history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  drama_id TEXT NOT NULL,
  title TEXT NOT NULL,
  cover TEXT,
  episode INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX history_provider_drama ON history (provider, drama_id);
