-- FORMA — initial schema
-- Applied by backend-node/src/db/migrate.ts inside a transaction.

-- ── Shared helpers ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ── Roles & users ───────────────────────────────────────────────────────────
CREATE TABLE roles (
  slug        text PRIMARY KEY CHECK (slug ~ '^[a-z_]+$'),
  name        text NOT NULL,
  description text NOT NULL DEFAULT '',
  rank        smallint NOT NULL UNIQUE  -- higher = more privileged
);

INSERT INTO roles (slug, name, description, rank) VALUES
  ('editor', 'Editor', 'Manage portfolio, services and testimonials; view enquiries.', 10),
  ('admin',  'Administrator', 'Everything an editor can do, plus manage enquiries and view analytics.', 20),
  ('owner',  'Owner', 'Full access including user management.', 30);

CREATE TABLE users (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email          text NOT NULL CHECK (email = lower(email) AND position('@' in email) > 1),
  name           text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  password_hash  text NOT NULL,
  role           text NOT NULL REFERENCES roles(slug) ON UPDATE CASCADE,
  is_active      boolean NOT NULL DEFAULT true,
  failed_logins  smallint NOT NULL DEFAULT 0,
  locked_until   timestamptz,
  last_login_at  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_key ON users (email);
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── Portfolio ───────────────────────────────────────────────────────────────
CREATE TABLE categories (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug        text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  sort_order  integer NOT NULL DEFAULT 0
);

CREATE TABLE projects (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug         text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text NOT NULL CHECK (length(title) BETWEEN 2 AND 120),
  category_id  integer NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  location     text NOT NULL CHECK (length(location) BETWEEN 2 AND 160),
  year         smallint NOT NULL CHECK (year BETWEEN 1990 AND 2100),
  area_sqft    integer CHECK (area_sqft IS NULL OR area_sqft > 0),
  summary      text NOT NULL CHECK (length(summary) <= 400),
  description  text NOT NULL DEFAULT '',
  concept      text NOT NULL DEFAULT '',
  materials    text[] NOT NULL DEFAULT '{}',
  featured     boolean NOT NULL DEFAULT false,
  is_sample    boolean NOT NULL DEFAULT false,  -- demo / concept-study content
  status       text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  sort_order   integer NOT NULL DEFAULT 0,
  created_by   integer REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_category_idx ON projects (category_id);
CREATE INDEX projects_public_idx ON projects (status, sort_order);
CREATE TRIGGER projects_updated_at BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE project_images (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id   integer NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  url          text NOT NULL,
  storage_key  text,                -- set for files uploaded to our storage
  alt          text NOT NULL DEFAULT '' CHECK (length(alt) <= 240),
  caption      text CHECK (caption IS NULL OR length(caption) <= 240),
  width        integer,
  height       integer,
  sort_order   integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_images_project_idx ON project_images (project_id, sort_order);

-- ── Services & testimonials ─────────────────────────────────────────────────
CREATE TABLE services (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug          text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name          text NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
  summary       text NOT NULL CHECK (length(summary) <= 300),
  description   text NOT NULL DEFAULT '',
  deliverables  text[] NOT NULL DEFAULT '{}',
  image_url     text,
  is_active     boolean NOT NULL DEFAULT true,
  sort_order    integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER services_updated_at BEFORE UPDATE ON services FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE testimonials (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quote         text NOT NULL CHECK (length(quote) BETWEEN 10 AND 600),
  author        text NOT NULL CHECK (length(author) BETWEEN 2 AND 120),
  context       text NOT NULL DEFAULT '',
  project_id    integer REFERENCES projects(id) ON DELETE SET NULL,
  is_sample     boolean NOT NULL DEFAULT false,
  is_published  boolean NOT NULL DEFAULT true,
  sort_order    integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- ── Enquiries ───────────────────────────────────────────────────────────────
CREATE SEQUENCE enquiry_reference_seq START 1;

CREATE TABLE enquiries (
  id                      integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference               text NOT NULL UNIQUE
                          DEFAULT ('FRM-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('enquiry_reference_seq')::text, 5, '0')),
  full_name               text NOT NULL CHECK (length(full_name) BETWEEN 2 AND 120),
  email                   text NOT NULL CHECK (length(email) <= 254 AND position('@' in email) > 1),
  phone                   text NOT NULL CHECK (length(phone) BETWEEN 8 AND 20),
  project_location        text NOT NULL CHECK (length(project_location) BETWEEN 2 AND 160),
  property_type           text NOT NULL CHECK (length(property_type) <= 80),
  property_size_sqft      integer NOT NULL CHECK (property_size_sqft BETWEEN 50 AND 500000),
  preferred_style         text NOT NULL CHECK (length(preferred_style) <= 80),
  budget_range            text NOT NULL CHECK (budget_range IN ('below_5l', '5_10l', '10_20l', '20_40l', '40_75l', '75l_plus')),
  timeline                text NOT NULL CHECK (timeline IN ('immediately', '1_3_months', '3_6_months', '6_plus_months', 'exploring')),
  description             text CHECK (description IS NULL OR length(description) <= 3000),
  service_id              integer REFERENCES services(id) ON DELETE SET NULL,
  reference_project_id    integer REFERENCES projects(id) ON DELETE SET NULL,
  consultation_requested  boolean NOT NULL DEFAULT false,
  status                  text NOT NULL DEFAULT 'new'
                          CHECK (status IN ('new', 'contacted', 'consultation_scheduled', 'in_progress', 'completed', 'rejected')),
  -- Populated by the Python intelligence service (nullable until scored)
  category                text,
  budget_tier             text,
  lead_score              smallint CHECK (lead_score IS NULL OR lead_score BETWEEN 0 AND 100),
  priority                text CHECK (priority IS NULL OR priority IN ('high', 'medium', 'low')),
  insights                jsonb,
  scored_at               timestamptz,
  -- Admin workflow
  internal_notes          text CHECK (internal_notes IS NULL OR length(internal_notes) <= 5000),
  assigned_to             integer REFERENCES users(id) ON DELETE SET NULL,
  -- Request metadata (IP stored only as a salted hash)
  source                  text NOT NULL DEFAULT 'website',
  ip_hash                 text,
  user_agent              text,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enquiries_status_idx ON enquiries (status, created_at DESC);
CREATE INDEX enquiries_created_idx ON enquiries (created_at DESC);
CREATE INDEX enquiries_unscored_idx ON enquiries (id) WHERE scored_at IS NULL;
CREATE INDEX enquiries_email_idx ON enquiries (lower(email));
CREATE TRIGGER enquiries_updated_at BEFORE UPDATE ON enquiries FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE enquiry_status_history (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enquiry_id   integer NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  from_status  text,
  to_status    text NOT NULL,
  note         text CHECK (note IS NULL OR length(note) <= 1000),
  changed_by   integer REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enquiry_status_history_enquiry_idx ON enquiry_status_history (enquiry_id, created_at);

-- Every email the system attempts is recorded, including skipped sends when
-- SMTP is not configured — so the admin can see exactly what happened.
CREATE TABLE email_log (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enquiry_id   integer REFERENCES enquiries(id) ON DELETE SET NULL,
  kind         text NOT NULL CHECK (kind IN ('studio_notification', 'client_acknowledgement')),
  recipient    text NOT NULL,
  subject      text NOT NULL,
  status       text NOT NULL CHECK (status IN ('sent', 'skipped', 'failed')),
  detail       text,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ── Analytics ───────────────────────────────────────────────────────────────
CREATE TABLE analytics_events (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type   text NOT NULL CHECK (event_type IN ('page_view', 'project_view', 'cta_click', 'enquiry_started', 'enquiry_submitted', 'whatsapp_click', 'filter_used')),
  path         text CHECK (path IS NULL OR length(path) <= 300),
  entity_type  text,
  entity_id    text,
  session_id   text CHECK (session_id IS NULL OR length(session_id) <= 64),
  referrer     text CHECK (referrer IS NULL OR length(referrer) <= 500),
  device       text CHECK (device IS NULL OR device IN ('mobile', 'tablet', 'desktop')),
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX analytics_events_type_time_idx ON analytics_events (event_type, created_at DESC);
CREATE INDEX analytics_events_time_idx ON analytics_events (created_at DESC);
