CREATE SCHEMA IF NOT EXISTS impacteers_app;

CREATE TABLE IF NOT EXISTS impacteers_app.records (
  collection text NOT NULL,
  id text NOT NULL,
  data jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  PRIMARY KEY (collection, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS dms_user_email
  ON impacteers_app.records (lower(data->>'email')) WHERE collection = 'users';
CREATE INDEX IF NOT EXISTS dms_linked_documents
  ON impacteers_app.records ((data->>'linkedRequestId')) WHERE collection = 'documents';

CREATE TABLE IF NOT EXISTS impacteers_app.passwords (
  user_id text PRIMARY KEY,
  password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS impacteers_app.sessions (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS dms_session_expiration ON impacteers_app.sessions (expires_at);

CREATE TABLE IF NOT EXISTS impacteers_app.files (
  id uuid PRIMARY KEY,
  collection text NOT NULL CHECK (collection IN ('documents', 'requests')),
  record_id text NOT NULL,
  uploaded_by text NOT NULL,
  mime_type text NOT NULL,
  bytes bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE SEQUENCE IF NOT EXISTS impacteers_app.request_number;
