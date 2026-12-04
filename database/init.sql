-- ─────────────────────────────────────────────────────────────────────────────
-- FORMA — one-time database bootstrap (run as a PostgreSQL superuser).
--
--   psql -U postgres -h localhost \
--        -v app_password="'<strong password>'" \
--        -v readonly_password="'<strong password>'" \
--        -f database/init.sql
--
-- Creates:
--   forma_app       — owner of the `forma` database; used by the Node API
--                     (reads + writes, runs migrations).
--   forma_readonly  — SELECT-only; used by the Python intelligence service
--                     for analytics so it can never modify business data.
-- Schema itself is created by migrations (database/migrations/*.sql) via
-- `npm run db:migrate` in backend-node.
-- ─────────────────────────────────────────────────────────────────────────────

\set ON_ERROR_STOP on

SELECT 'CREATE ROLE forma_app LOGIN PASSWORD ' || quote_literal(:app_password)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'forma_app') \gexec
ALTER ROLE forma_app WITH LOGIN PASSWORD :app_password;

SELECT 'CREATE ROLE forma_readonly LOGIN PASSWORD ' || quote_literal(:readonly_password)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'forma_readonly') \gexec
ALTER ROLE forma_readonly WITH LOGIN PASSWORD :readonly_password;

SELECT 'CREATE DATABASE forma OWNER forma_app ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'forma') \gexec

\connect forma

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO forma_app;
GRANT USAGE ON SCHEMA public TO forma_readonly;
GRANT CONNECT ON DATABASE forma TO forma_readonly;

-- Read-only role gets SELECT on everything forma_app creates, now and later.
ALTER DEFAULT PRIVILEGES FOR ROLE forma_app IN SCHEMA public GRANT SELECT ON TABLES TO forma_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO forma_readonly;
ALTER ROLE forma_readonly SET default_transaction_read_only = on;
