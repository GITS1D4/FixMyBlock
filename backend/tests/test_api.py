from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_file = tmp_path / "test_fixmyblock.db"
    monkeypatch.setenv("FIXMYBLOCK_DB_PATH", str(db_file))
    with TestClient(main.app) as test_client:
        yield test_client


def test_startup_seeds_six_hyderabad_issues(client: TestClient):
    res = client.get("/issues")
    assert res.status_code == 200
    issues = res.json()
    assert len(issues) == 6
    # Issues must be sorted by priority_score descending
    scores = [item["priority_score"] for item in issues]
    assert scores == sorted(scores, reverse=True)


def test_filter_issues_by_status_category_and_area(client: TestClient):
    res = client.get("/issues", params={"status": "OPEN", "category": "Road"})
    assert res.status_code == 200
    issues = res.json()
    assert len(issues) == 1
    assert issues[0]["area"] == "Madhapur"

    area_res = client.get("/issues", params={"area": "banjara"})
    assert area_res.status_code == 200
    area_issues = area_res.json()
    assert len(area_issues) == 1
    assert area_issues[0]["category"] == "Garbage"


def test_create_new_issue_calculates_initial_priority(client: TestClient):
    payload = {
        "title": "Waterlogging Near Kondapur Signal",
        "category": "Drainage",
        "area": "Kondapur",
        "description": "Blocked side drain overflowing onto the main service road.",
        "severity": 4,
    }
    res = client.post("/issues", json=payload)
    assert res.status_code == 201
    body = res.json()
    assert body["duplicate_detected"] is False
    issue = body["issue"]
    assert issue["status"] == "OPEN"
    assert issue["report_count"] == 1
    # priority_score = severity * 2 + report_count * 1.5 = 4 * 2 + 1 * 1.5 = 9.5
    assert issue["priority_score"] == 9.5


def test_duplicate_detection_case_insensitive_and_priority_recalculation(
    client: TestClient,
):
    # Seeded Madhapur Road issue starts with severity=5, report_count=4, priority=16.0
    before = client.get(
        "/issues", params={"category": "Road", "area": "Madhapur"}
    ).json()
    assert len(before) == 1
    original = before[0]
    assert original["status"] == "OPEN"
    assert original["report_count"] == 4
    assert original["priority_score"] == 16.0

    # Submit duplicate with mixed-case area and extra whitespace
    dup_payload = {
        "title": "Large crater near Madhapur main road",
        "category": "Road",
        "area": "  mAdHaPuR  ",
        "description": "Traffic completely slowed down due to broken asphalt.",
        "severity": 3,
    }
    res = client.post("/issues", json=dup_payload)
    assert res.status_code == 200
    body = res.json()
    assert body["duplicate_detected"] is True

    merged = body["issue"]
    assert merged["id"] == original["id"]
    assert merged["report_count"] == 5
    # priority_score = 5 * 2 + 5 * 1.5 = 17.5
    assert merged["priority_score"] == 17.5

    # Submit another duplicate on an IN_PROGRESS issue (Kukatpally Drainage: severity=5, report_count=5)
    dup_in_progress = {
        "title": "Drainage still clogged at Kukatpally",
        "category": "Drainage",
        "area": "KUKATPALLY",
        "description": "Water still accumulating near the metro pillar.",
        "severity": 4,
    }
    res2 = client.post("/issues", json=dup_in_progress)
    assert res2.status_code == 200
    body2 = res2.json()
    assert body2["duplicate_detected"] is True
    assert body2["issue"]["report_count"] == 6
    # priority_score = 5 * 2 + 6 * 1.5 = 19.0
    assert body2["issue"]["priority_score"] == 19.0


def test_resolved_issue_is_not_treated_as_duplicate(client: TestClient):
    # Seeded Jubilee Hills Road issue is RESOLVED, so a new report should create a new issue
    payload = {
        "title": "New Road Cave-In Near Jubilee Hills Road No. 36",
        "category": "Road",
        "area": "jubilee hills",
        "description": "Fresh tarmac subsidence appeared after heavy tanker movement.",
        "severity": 4,
    }
    res = client.post("/issues", json=payload)
    assert res.status_code == 201
    body = res.json()
    assert body["duplicate_detected"] is False
    assert body["issue"]["status"] == "OPEN"
    assert body["issue"]["report_count"] == 1
    assert body["issue"]["priority_score"] == 9.5


def test_status_transitions_workflow_and_validation(client: TestClient):
    create_res = client.post(
        "/issues",
        json={
            "title": "Flickering Streetlights Near Secunderabad Station",
            "category": "Streetlight",
            "area": "Secunderabad",
            "description": "Multiple poles near platform road east gate turn off intermittently.",
            "severity": 3,
        },
    )
    issue_id = create_res.json()["issue"]["id"]

    # Skipping directly from OPEN -> RESOLVED must fail
    skip_res = client.patch(
        f"/issues/{issue_id}/status", json={"status": "RESOLVED"}
    )
    assert skip_res.status_code == 400

    # Valid: OPEN -> IN_PROGRESS
    in_progress_res = client.patch(
        f"/issues/{issue_id}/status", json={"status": "IN_PROGRESS"}
    )
    assert in_progress_res.status_code == 200
    assert in_progress_res.json()["status"] == "IN_PROGRESS"

    # Reversing IN_PROGRESS -> OPEN must fail
    revert_res = client.patch(
        f"/issues/{issue_id}/status", json={"status": "OPEN"}
    )
    assert revert_res.status_code == 400

    # Valid: IN_PROGRESS -> RESOLVED
    resolved_res = client.patch(
        f"/issues/{issue_id}/status", json={"status": "RESOLVED"}
    )
    assert resolved_res.status_code == 200
    assert resolved_res.json()["status"] == "RESOLVED"

    # Further transition from RESOLVED must fail
    after_resolved = client.patch(
        f"/issues/{issue_id}/status", json={"status": "IN_PROGRESS"}
    )
    assert after_resolved.status_code == 400

    # Unknown issue ID returns 404
    missing_res = client.patch("/issues/99999/status", json={"status": "IN_PROGRESS"})
    assert missing_res.status_code == 404


def test_analytics_endpoint_counts_and_top_priority(client: TestClient):
    res = client.get("/analytics")
    assert res.status_code == 200
    data = res.json()

    assert data["total_issues"] == 6
    assert data["by_status"] == {"OPEN": 3, "IN_PROGRESS": 2, "RESOLVED": 1}
    assert data["by_category"] == {
        "Road": 2,
        "Garbage": 1,
        "Water": 1,
        "Streetlight": 1,
        "Drainage": 1,
    }
    top = data["top_priority_issues"]
    assert len(top) == 5
    assert top[0]["area"] == "Kukatpally"
    assert top[0]["priority_score"] == 17.5
