-- UniLine PostgreSQL Initialization Script
-- Creates two separate databases with dedicated users and least-privilege access:
--   1. uniline_auth     (authentication, sessions, credentials, roles)
--   2. uniline_academic (university entities, schedules, grades, attendance, audit)

CREATE USER uniline_auth_user WITH PASSWORD 'change_me_auth_db_pass';
CREATE USER uniline_academic_user WITH PASSWORD 'change_me_academic_db_pass';

CREATE DATABASE uniline_auth OWNER uniline_auth_user ENCODING 'UTF8';
CREATE DATABASE uniline_academic OWNER uniline_academic_user ENCODING 'UTF8';

\connect uniline_auth
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
GRANT ALL PRIVILEGES ON DATABASE uniline_auth TO uniline_auth_user;
GRANT ALL ON SCHEMA public TO uniline_auth_user;

\connect uniline_academic
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
GRANT ALL PRIVILEGES ON DATABASE uniline_academic TO uniline_academic_user;
GRANT ALL ON SCHEMA public TO uniline_academic_user;
