CREATE TABLE rooms (
  code TEXT PRIMARY KEY NOT NULL,
  rev INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  body TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX rooms_expiry ON rooms (expires);
