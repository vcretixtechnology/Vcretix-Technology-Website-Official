CREATE SCHEMA IF NOT EXISTS vcretix;
REVOKE ALL ON SCHEMA vcretix FROM PUBLIC;

CREATE TABLE vcretix.enquiries (
  id uuid PRIMARY KEY,
  reference text NOT NULL UNIQUE CHECK (reference ~ '^VC-[A-F0-9]{12}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  request_hash text NOT NULL,
  source_hash text NOT NULL,
  email_hash text NOT NULL,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 254),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 7 AND 30),
  service text NOT NULL CHECK (char_length(service) BETWEEN 1 AND 100),
  requirements text NOT NULL CHECK (char_length(requirements) BETWEEN 15 AND 5000),
  details jsonb NOT NULL CHECK (jsonb_typeof(details) = 'object'),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','in_progress','converted','closed')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX enquiries_source_recent ON vcretix.enquiries (source_hash, created_at DESC);
CREATE INDEX enquiries_email_recent ON vcretix.enquiries (email_hash, created_at DESC);
CREATE INDEX enquiries_status_recent ON vcretix.enquiries (status, created_at DESC);

CREATE TABLE vcretix.enquiry_email_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES vcretix.enquiries(id) ON DELETE CASCADE,
  attempted_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  status text NOT NULL CHECK (status IN ('pending','accepted','failed','unconfigured')),
  CHECK ((status = 'pending') = (completed_at IS NULL))
);

CREATE INDEX enquiry_deliveries_recent ON vcretix.enquiry_email_deliveries (enquiry_id, attempted_at DESC);

ALTER TABLE vcretix.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE vcretix.enquiry_email_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON vcretix.enquiries, vcretix.enquiry_email_deliveries FROM PUBLIC, anon, authenticated;
