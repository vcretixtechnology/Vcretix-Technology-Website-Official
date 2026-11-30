CREATE TABLE vcretix.admin_activity (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id text NOT NULL REFERENCES vcretix.admins(id),
  action text NOT NULL,
  resource text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_activity_recent ON vcretix.admin_activity (created_at DESC);
ALTER TABLE vcretix.admin_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON vcretix.admin_activity FROM PUBLIC, anon, authenticated;
