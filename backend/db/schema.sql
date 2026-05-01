-- ResumeForge Database Schema
-- Spec: database (Postgres)
-- Tables: users, resumes, cover_letters, share_links
-- Indexes: resumes_user_id, share_links_ttl
--
-- Run once on a fresh Postgres instance:
--   psql -h $PGHOST -U $PGUSER -d $PGDATABASE -f schema.sql
--
-- All UUIDs use gen_random_uuid() (requires pgcrypto or pg ≥ 13).

-- ─── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- for gen_random_uuid() on pg < 13

-- ─── Users ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    email      TEXT         NOT NULL UNIQUE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- Profile (optional — populated on first save)
    display_name TEXT,
    avatar_url   TEXT,

    -- Anonymous sessions are stored here too (email = session_id@anon.local)
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,

    -- Soft delete — keeps FK references intact
    deleted_at TIMESTAMPTZ
);

COMMENT ON TABLE users IS
    'All users including anonymous sessions. Anonymous users have is_anonymous=TRUE.';

-- ─── Resumes ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS resumes (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- Full resume state as JSONB — matches the Zustand ResumeData shape
    data       JSONB        NOT NULL DEFAULT '{}',
    -- Selected template name (e.g. "modern", "classic")
    template   TEXT         NOT NULL DEFAULT 'modern',
    -- Human-readable label set by the user
    label      TEXT,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- Track the last compiled LaTeX and PDF (stored in S3; URL here)
    pdf_url    TEXT,
    tex_url    TEXT,

    -- ATS score snapshot (updated on each compile/score)
    ats_score  SMALLINT CHECK (ats_score BETWEEN 0 AND 100),

    -- Soft delete
    deleted_at TIMESTAMPTZ
);

COMMENT ON TABLE resumes IS
    'One row per resume. data is the full JSONB state matching ResumeData.';

-- Trigger: keep updated_at current on every UPDATE
CREATE OR REPLACE FUNCTION _set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_resumes_updated_at ON resumes;
CREATE TRIGGER trg_resumes_updated_at
    BEFORE UPDATE ON resumes
    FOR EACH ROW EXECUTE FUNCTION _set_updated_at();

-- ─── Cover Letters ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cover_letters (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_id  UUID         NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    user_id    UUID         NOT NULL REFERENCES users(id)   ON DELETE CASCADE,

    -- Which tone/mode this variant is (formal | startup | technical | custom)
    mode       TEXT         NOT NULL DEFAULT 'formal',
    -- Plain text content (editable)
    content    TEXT         NOT NULL,
    -- Generated LaTeX source
    latex      TEXT,
    -- Company and role this letter targets
    company    TEXT,
    job_title  TEXT,
    -- Job description used to generate (truncated to 4KB for storage)
    jd_snippet TEXT,

    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    -- Soft delete
    deleted_at TIMESTAMPTZ
);

DROP TRIGGER IF EXISTS trg_cover_letters_updated_at ON cover_letters;
CREATE TRIGGER trg_cover_letters_updated_at
    BEFORE UPDATE ON cover_letters
    FOR EACH ROW EXECUTE FUNCTION _set_updated_at();

COMMENT ON TABLE cover_letters IS
    'Each row is one variant (mode) of a cover letter tied to a resume.';

-- ─── Share Links ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS share_links (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    resume_id  UUID         NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,

    -- Short token for the URL (e.g. /r/{token})
    token      TEXT         NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(12), 'base64url'),
    -- Password protection (bcrypt hash) — NULL means public
    password_hash TEXT,

    -- Expiry — NULL means no expiry
    ttl        TIMESTAMPTZ,

    -- View counter
    view_count BIGINT       NOT NULL DEFAULT 0,

    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE share_links IS
    'Shareable resume links. TTL=NULL means the link never expires.';

-- ─── Indexes (spec: indexes.resumes_user_id + share_links_ttl) ────────────────
CREATE INDEX IF NOT EXISTS idx_resumes_user_id
    ON resumes (user_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_share_links_ttl
    ON share_links (ttl)
    WHERE ttl IS NOT NULL;

-- Additional performance indexes
CREATE INDEX IF NOT EXISTS idx_resumes_updated_at
    ON resumes (updated_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cover_letters_resume_id
    ON cover_letters (resume_id)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_share_links_token
    ON share_links (token);

CREATE INDEX IF NOT EXISTS idx_users_email
    ON users (email)
    WHERE deleted_at IS NULL;

-- ─── Compile Jobs Audit Log (optional — for observability) ────────────────────
CREATE TABLE IF NOT EXISTS compile_jobs (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id      TEXT         NOT NULL UNIQUE,  -- matches Redis job_id
    resume_id   UUID         REFERENCES resumes(id) ON DELETE SET NULL,
    user_id     UUID         REFERENCES users(id)   ON DELETE SET NULL,

    status      TEXT         NOT NULL,   -- success | error | dead_letter | fallback
    compiler    TEXT,                    -- tectonic | pdflatex | puppeteer
    duration_ms INTEGER,
    error_msg   TEXT,

    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_compile_jobs_user_id
    ON compile_jobs (user_id, created_at DESC);

COMMENT ON TABLE compile_jobs IS
    'Audit log for LaTeX compile jobs. Populated by the FastAPI WebSocket handler on completion.';
