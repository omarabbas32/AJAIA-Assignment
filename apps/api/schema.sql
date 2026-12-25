BEGIN;
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL
);
INSERT INTO users VALUES ('alex','Alex Morgan'), ('sarah','Sarah Chen'), ('james','James Wilson')
ON CONFLICT DO NOTHING;

ALTER TABLE users ADD COLUMN IF NOT EXISTS email text UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  account text NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days'
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner text NOT NULL REFERENCES users,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  content jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  updated timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE documents ADD COLUMN IF NOT EXISTS live_state bytea;

CREATE TABLE IF NOT EXISTS permissions (
  document uuid REFERENCES documents ON DELETE CASCADE,
  recipient text REFERENCES users,
  role text NOT NULL CHECK (role IN ('viewer','editor')),
  PRIMARY KEY (document,recipient)
);
COMMIT;
