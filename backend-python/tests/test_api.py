"""API tests: authentication, validation, and every endpoint against the (read-only) database."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.config import get_settings
from app.core.db import get_engine
from app.main import app

client = TestClient(app)
KEY = {"X-Service-Key": get_settings().service_key}

ENQUIRY = {
    "id": 1,
    "property_type": "Apartment",
    "property_size_sqft": 1850,
    "preferred_style": "Japandi",
    "budget_range": "20_40l",
    "timeline": "1_3_months",
    "description": "Kitchen island, oak and linen.",
    "consultation_requested": True,
    "project_location": "Whitefield, Bengaluru",
    "service_slug": None,
}


def test_health_is_public():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["database"] == "ok"


@pytest.mark.parametrize("headers", [{}, {"X-Service-Key": "wrong-key-wrong-key-wrong-key"}])
def test_endpoints_require_service_key(headers):
    assert client.post("/v1/enquiries/score", json=ENQUIRY, headers=headers).status_code == 401
    assert client.get("/v1/analytics/summary", headers=headers).status_code == 401


def test_score_endpoint_contract():
    r = client.post("/v1/enquiries/score", json=ENQUIRY, headers=KEY)
    assert r.status_code == 200
    body = r.json()
    assert set(body) == {"category", "budget_tier", "lead_score", "priority", "insights"}
    assert body["priority"] in ("high", "medium", "low")
    for k in ("summary", "reasons", "recommended_styles", "suggested_services", "next_action", "budget", "score_breakdown"):
        assert k in body["insights"]


def test_score_rejects_invalid_input():
    bad = {**ENQUIRY, "budget_range": "lots"}
    assert client.post("/v1/enquiries/score", json=bad, headers=KEY).status_code == 422


def test_project_recommendations_from_database():
    r = client.get("/v1/recommendations/projects", params={"style": "Japandi", "property_type": "Apartment", "budget": "20_40l", "size_sqft": 1850}, headers=KEY)
    assert r.status_code == 200
    body = r.json()
    assert len(body["styles"]) == 3
    with get_engine().connect() as conn:
        published = conn.execute(text("SELECT count(*) FROM projects WHERE status = 'published'")).scalar_one()
    if published:
        assert 1 <= len(body["projects"]) <= 3
        assert all(p["slug"] and p["reason"] for p in body["projects"])
        scores = [p["score"] for p in body["projects"]]
        assert scores == sorted(scores, reverse=True)


@pytest.mark.parametrize("report", ["summary", "funnel", "budgets", "trends", "leads", "traffic"])
def test_analytics_reports(report):
    r = client.get(f"/v1/analytics/{report}", params={"days": 30}, headers=KEY)
    assert r.status_code == 200
    assert r.json()["window_days"] == 30


def test_analytics_validation():
    assert client.get("/v1/analytics/summary", params={"days": 1}, headers=KEY).status_code == 422
    assert client.get("/v1/analytics/not-a-report", headers=KEY).status_code == 422


def test_budget_report_covers_all_bands():
    bands = client.get("/v1/analytics/budgets", headers=KEY).json()["bands"]
    assert [b["budget_range"] for b in bands] == ["below_5l", "5_10l", "10_20l", "20_40l", "40_75l", "75l_plus"]


def test_database_connection_is_read_only():
    with get_engine().connect() as conn:
        with pytest.raises(Exception):
            conn.execute(text("UPDATE projects SET title = title"))
