from __future__ import annotations

import os
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

Category = Literal["Road", "Garbage", "Water", "Streetlight", "Drainage"]
IssueStatus = Literal["OPEN", "IN_PROGRESS", "RESOLVED"]

CATEGORIES: tuple[Category, ...] = (
    "Road",
    "Garbage",
    "Water",
    "Streetlight",
    "Drainage",
)
STATUSES: tuple[IssueStatus, ...] = ("OPEN", "IN_PROGRESS", "RESOLVED")

ALLOWED_TRANSITIONS: dict[IssueStatus, set[IssueStatus]] = {
    "OPEN": {"IN_PROGRESS"},
    "IN_PROGRESS": {"RESOLVED"},
    "RESOLVED": set(),
}

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "fixmyblock.db"


def get_db_path() -> Path:
    env_path = os.getenv("FIXMYBLOCK_DB_PATH")
    return Path(env_path) if env_path else DEFAULT_DB_PATH


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def calculate_priority_score(severity: int, report_count: int) -> float:
    return round(severity * 2 + report_count * 1.5, 2)


def get_connection() -> sqlite3.Connection:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(seed: bool = True) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS issues (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                category TEXT NOT NULL CHECK (
                    category IN ('Road', 'Garbage', 'Water', 'Streetlight', 'Drainage')
                ),
                area TEXT NOT NULL,
                description TEXT NOT NULL,
                severity INTEGER NOT NULL CHECK (severity BETWEEN 1 AND 5),
                status TEXT NOT NULL DEFAULT 'OPEN' CHECK (
                    status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')
                ),
                priority_score REAL NOT NULL,
                report_count INTEGER NOT NULL DEFAULT 1 CHECK (report_count >= 1),
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_issues_dup_lookup
            ON issues (category, LOWER(TRIM(area)), status)
            """
        )
        conn.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_issues_priority
            ON issues (priority_score DESC, created_at DESC)
            """
        )
        if seed:
            seed_database_if_empty(conn)
        conn.commit()


def seed_database_if_empty(conn: sqlite3.Connection) -> None:
    count = conn.execute("SELECT COUNT(*) FROM issues").fetchone()[0]
    if count > 0:
        return

    now = datetime.now(timezone.utc).replace(microsecond=0)
    seed_rows = [
        (
            "Deep Potholes Near Cyber Towers Junction",
            "Road",
            "Madhapur",
            "Multiple deep potholes along the HITEC City main carriageway causing severe peak-hour congestion and two-wheeler skids.",
            5,
            "OPEN",
            4,
            now - timedelta(days=3, hours=4),
            now - timedelta(hours=5),
        ),
        (
            "Overflowing Garbage Bins Behind Road No. 12",
            "Garbage",
            "Banjara Hills",
            "Municipal compactor bins have remained uncleared for 3 days, leading to foul odor and stray animal gathering near residential lanes.",
            4,
            "OPEN",
            3,
            now - timedelta(days=2, hours=6),
            now - timedelta(hours=8),
        ),
        (
            "Stormwater Drain Blockage Causing Waterlogging",
            "Drainage",
            "Kukatpally",
            "Clogged stormwater culvert near KPHB Phase 3 bus stop results in knee-deep stagnation even after brief rainfall.",
            5,
            "IN_PROGRESS",
            5,
            now - timedelta(days=4, hours=2),
            now - timedelta(hours=2),
        ),
        (
            "Main Pipeline Leakage & Low Water Pressure",
            "Water",
            "Gachibowli",
            "Continuous clean-water leakage from an underground HMWSSB valve junction near Indira Nagar reducing morning supply pressure.",
            4,
            "IN_PROGRESS",
            2,
            now - timedelta(days=2, hours=1),
            now - timedelta(hours=6),
        ),
        (
            "Non-Functional LED Streetlights Along Flyover Approach",
            "Streetlight",
            "Begumpet",
            "Seven consecutive streetlight poles near Prakash Nagar metro stretch have been dark for over a week, creating pedestrian safety risks.",
            3,
            "OPEN",
            2,
            now - timedelta(days=1, hours=12),
            now - timedelta(hours=10),
        ),
        (
            "Broken Manhole Cover & Footpath Patch Restored",
            "Road",
            "Jubilee Hills",
            "Cracked concrete slab near Check Post pedestrian crossing was barricaded and replaced by GHMC maintenance crew.",
            3,
            "RESOLVED",
            2,
            now - timedelta(days=5, hours=3),
            now - timedelta(days=1, hours=4),
        ),
    ]

    conn.executemany(
        """
        INSERT INTO issues (
            title, category, area, description, severity, status,
            priority_score, report_count, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                title,
                category,
                area,
                description,
                severity,
                issue_status,
                calculate_priority_score(severity, report_count),
                report_count,
                created_at.isoformat(),
                updated_at.isoformat(),
            )
            for (
                title,
                category,
                area,
                description,
                severity,
                issue_status,
                report_count,
                created_at,
                updated_at,
            ) in seed_rows
        ],
    )


class IssueCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=150)
    category: Category
    area: str = Field(..., min_length=2, max_length=100)
    description: str = Field(..., min_length=5, max_length=1000)
    severity: int = Field(..., ge=1, le=5)

    @field_validator("title", "area", "description")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned


class IssueStatusUpdate(BaseModel):
    status: IssueStatus


class IssueOut(BaseModel):
    id: int
    title: str
    category: Category
    area: str
    description: str
    severity: int
    status: IssueStatus
    priority_score: float
    report_count: int
    created_at: str
    updated_at: str


class IssueCreateResponse(BaseModel):
    duplicate_detected: bool
    message: str
    issue: IssueOut


class AnalyticsResponse(BaseModel):
    total_issues: int
    by_status: dict[str, int]
    by_category: dict[str, int]
    top_priority_issues: list[IssueOut]


def row_to_issue(row: sqlite3.Row) -> IssueOut:
    return IssueOut(
        id=row["id"],
        title=row["title"],
        category=row["category"],
        area=row["area"],
        description=row["description"],
        severity=row["severity"],
        status=row["status"],
        priority_score=row["priority_score"],
        report_count=row["report_count"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db(seed=True)
    yield


app = FastAPI(
    title="FixMyBlock — Civic Issue Intelligence & Resolution Platform",
    version="1.0.0",
    description="API for reporting, deduplicating, prioritizing, and resolving civic issues.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/issues", response_model=list[IssueOut])
def list_issues(
    issue_status: Optional[IssueStatus] = Query(default=None, alias="status"),
    category: Optional[Category] = Query(default=None),
    area: Optional[str] = Query(default=None),
) -> list[IssueOut]:
    clauses: list[str] = []
    params: list[object] = []

    if issue_status is not None:
        clauses.append("status = ?")
        params.append(issue_status)
    if category is not None:
        clauses.append("category = ?")
        params.append(category)
    if area is not None and area.strip():
        clauses.append("LOWER(area) LIKE ?")
        params.append(f"%{area.strip().lower()}%")

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    query = (
        f"SELECT * FROM issues {where_sql} "
        "ORDER BY priority_score DESC, created_at DESC, id DESC"
    )

    with get_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    return [row_to_issue(row) for row in rows]


@app.post("/issues", response_model=IssueCreateResponse)
def create_issue(
    payload: IssueCreate, response: Response
) -> IssueCreateResponse:
    now = utc_now_iso()

    with get_connection() as conn:
        existing = conn.execute(
            """
            SELECT * FROM issues
            WHERE category = ?
              AND LOWER(TRIM(area)) = LOWER(TRIM(?))
              AND status IN ('OPEN', 'IN_PROGRESS')
            ORDER BY priority_score DESC, id ASC
            LIMIT 1
            """,
            (payload.category, payload.area),
        ).fetchone()

        if existing is not None:
            new_report_count = int(existing["report_count"]) + 1
            new_priority_score = calculate_priority_score(
                int(existing["severity"]), new_report_count
            )
            conn.execute(
                """
                UPDATE issues
                SET report_count = ?, priority_score = ?, updated_at = ?
                WHERE id = ?
                """,
                (new_report_count, new_priority_score, now, existing["id"]),
            )
            conn.commit()
            updated = conn.execute(
                "SELECT * FROM issues WHERE id = ?", (existing["id"],)
            ).fetchone()
            response.status_code = status.HTTP_200_OK
            issue_out = row_to_issue(updated)
            return IssueCreateResponse(
                duplicate_detected=True,
                message=(
                    f"Similar active {issue_out.category} issue already exists in "
                    f"{issue_out.area} (Issue #{issue_out.id}). Your report was merged "
                    f"(reports: {issue_out.report_count}, priority: {issue_out.priority_score})."
                ),
                issue=issue_out,
            )

        priority_score = calculate_priority_score(payload.severity, 1)
        cursor = conn.execute(
            """
            INSERT INTO issues (
                title, category, area, description, severity, status,
                priority_score, report_count, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, 'OPEN', ?, 1, ?, ?)
            """,
            (
                payload.title,
                payload.category,
                payload.area,
                payload.description,
                payload.severity,
                priority_score,
                now,
                now,
            ),
        )
        conn.commit()
        created = conn.execute(
            "SELECT * FROM issues WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()

    response.status_code = status.HTTP_201_CREATED
    return IssueCreateResponse(
        duplicate_detected=False,
        message="Civic issue reported and queued for municipal review.",
        issue=row_to_issue(created),
    )


@app.patch("/issues/{issue_id}/status", response_model=IssueOut)
def update_issue_status(
    issue_id: int, payload: IssueStatusUpdate
) -> IssueOut:
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT * FROM issues WHERE id = ?", (issue_id,)
        ).fetchone()
        if existing is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Issue #{issue_id} not found.",
            )

        current_status: IssueStatus = existing["status"]
        target_status: IssueStatus = payload.status
        allowed = ALLOWED_TRANSITIONS[current_status]
        if target_status not in allowed:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Invalid status transition from '{current_status}' to "
                    f"'{target_status}'. Allowed workflow: OPEN -> IN_PROGRESS -> RESOLVED."
                ),
            )

        now = utc_now_iso()
        conn.execute(
            "UPDATE issues SET status = ?, updated_at = ? WHERE id = ?",
            (target_status, now, issue_id),
        )
        conn.commit()
        updated = conn.execute(
            "SELECT * FROM issues WHERE id = ?", (issue_id,)
        ).fetchone()

    return row_to_issue(updated)


@app.get("/analytics", response_model=AnalyticsResponse)
def get_analytics() -> AnalyticsResponse:
    by_status: dict[str, int] = {s: 0 for s in STATUSES}
    by_category: dict[str, int] = {c: 0 for c in CATEGORIES}

    with get_connection() as conn:
        for row in conn.execute(
            "SELECT status, COUNT(*) AS cnt FROM issues GROUP BY status"
        ).fetchall():
            by_status[row["status"]] = int(row["cnt"])

        for row in conn.execute(
            "SELECT category, COUNT(*) AS cnt FROM issues GROUP BY category"
        ).fetchall():
            by_category[row["category"]] = int(row["cnt"])

        top_rows = conn.execute(
            """
            SELECT * FROM issues
            ORDER BY priority_score DESC, report_count DESC, id ASC
            LIMIT 5
            """
        ).fetchall()

    return AnalyticsResponse(
        total_issues=sum(by_status.values()),
        by_status=by_status,
        by_category=by_category,
        top_priority_issues=[row_to_issue(row) for row in top_rows],
    )
