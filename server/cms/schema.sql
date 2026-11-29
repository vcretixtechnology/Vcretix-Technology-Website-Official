CREATE SCHEMA IF NOT EXISTS vcretix;
REVOKE ALL ON SCHEMA vcretix FROM PUBLIC;
CREATE TABLE IF NOT EXISTS vcretix.site (
  id integer PRIMARY KEY CHECK(id=1), revision integer NOT NULL DEFAULT 0,
  content jsonb NOT NULL DEFAULT '{}', settings jsonb NOT NULL DEFAULT '{}'
);
INSERT INTO vcretix.site(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS vcretix.records (
  id text PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('projects','services','categories','media')),
  slug text, doc jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(kind,slug)
);
CREATE INDEX IF NOT EXISTS records_kind_status ON vcretix.records(kind,(doc->>'status'));
CREATE TABLE IF NOT EXISTS vcretix.references (
  owner_id text REFERENCES vcretix.records(id) ON DELETE CASCADE,
  field text NOT NULL, target_id text REFERENCES vcretix.records(id) ON DELETE RESTRICT,
  PRIMARY KEY(owner_id, field, target_id)
);
CREATE INDEX IF NOT EXISTS reference_targets ON vcretix.references(target_id);
CREATE TABLE IF NOT EXISTS vcretix.featured (
 project_id text PRIMARY KEY REFERENCES vcretix.records(id) ON DELETE CASCADE, position integer NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS vcretix.admins (
 id text PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL,
 role text NOT NULL DEFAULT 'admin' CHECK(role='admin'), active boolean NOT NULL DEFAULT true,
 password_hash text, provider_id text UNIQUE, credential_version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((provider_id IS NULL) <> (password_hash IS NULL))
);
CREATE TABLE IF NOT EXISTS vcretix.sessions (
 token_hash text PRIMARY KEY, admin_id text NOT NULL REFERENCES vcretix.admins(id) ON DELETE CASCADE,
 csrf text NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON vcretix.sessions(expires_at);
CREATE TABLE IF NOT EXISTS vcretix.recovery (
 token_hash text PRIMARY KEY, admin_id text NOT NULL UNIQUE REFERENCES vcretix.admins(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
ALTER TABLE vcretix.site ENABLE ROW LEVEL SECURITY;
ALTER TABLE vcretix.records ENABLE ROW LEVEL SECURITY;
ALTER TABLE vcretix.references ENABLE ROW LEVEL SECURITY;
ALTER TABLE vcretix.featured ENABLE ROW LEVEL SECURITY;
ALTER TABLE vcretix.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE vcretix.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vcretix.recovery ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA vcretix FROM PUBLIC;
