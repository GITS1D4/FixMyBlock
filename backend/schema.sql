-- FixMyBlock — PostgreSQL-Compatible Reference Schema
-- Production counterpart to the MVP SQLite database (fixmyblock.db).

CREATE TABLE IF NOT EXISTS issues (
    id              BIGSERIAL PRIMARY KEY,
    title           VARCHAR(150) NOT NULL,
    category        VARCHAR(32) NOT NULL
                        CHECK (category IN ('Road', 'Garbage', 'Water', 'Streetlight', 'Drainage')),
    area            VARCHAR(100) NOT NULL,
    description     TEXT NOT NULL,
    severity        SMALLINT NOT NULL
                        CHECK (severity BETWEEN 1 AND 5),
    status          VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                        CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
    priority_score  DOUBLE PRECISION NOT NULL,
    report_count    INTEGER NOT NULL DEFAULT 1
                        CHECK (report_count >= 1),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast lookup for duplicate detection on active issues (same category + case-insensitive area)
CREATE INDEX IF NOT EXISTS idx_issues_active_duplicate
    ON issues (category, LOWER(BTRIM(area)))
    WHERE status IN ('OPEN', 'IN_PROGRESS');

-- Fast sorting for priority triage queues and analytics
CREATE INDEX IF NOT EXISTS idx_issues_priority_queue
    ON issues (priority_score DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_issues_status
    ON issues (status);
