BEGIN;
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL
);
INSERT INTO users VALUES ('alex','Alex Morgan'), ('sarah','Sarah Chen'), ('james','James Wilson')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner text NOT NULL REFERENCES users,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  content jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  updated timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  document uuid REFERENCES documents ON DELETE CASCADE,
  recipient text REFERENCES users,
  role text NOT NULL CHECK (role IN ('viewer','editor')),
  PRIMARY KEY (document,recipient)
);
COMMIT;
