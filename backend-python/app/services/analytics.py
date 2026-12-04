"""Analytics & reporting over the live database (read-only).

Every report takes a `days` window and returns plain JSON-serialisable data.
"""

from datetime import date
from typing import Any

from sqlalchemy.engine import Connection

from ..core.db import one, rows
from .knowledge import BUDGET_LABELS, BUDGET_ORDER, budget_midpoint

WINDOW = "created_at >= now() - make_interval(days => :days)"
PREV_WINDOW = "created_at >= now() - make_interval(days => :days * 2) AND created_at < now() - make_interval(days => :days)"
OPEN_STATUSES = ("new", "contacted", "consultation_scheduled", "in_progress")


def _pct(n: float, d: float) -> float | None:
    return round(100.0 * n / d, 1) if d else None


def summary(conn: Connection, days: int) -> dict[str, Any]:
    cur = one(
        conn,
        f"""SELECT count(*)::int AS enquiries,
                   count(*) FILTER (WHERE status = 'completed')::int AS completed,
                   count(*) FILTER (WHERE status = 'rejected')::int AS rejected,
                   count(*) FILTER (WHERE priority = 'high')::int AS high_priority,
                   count(*) FILTER (WHERE consultation_requested)::int AS consultations,
                   round(avg(lead_score)::numeric, 1) AS avg_lead_score,
                   count(*) FILTER (WHERE scored_at IS NULL)::int AS unscored
            FROM enquiries WHERE {WINDOW}""",
        days=days,
    )
    prev = one(conn, f"SELECT count(*)::int AS enquiries FROM enquiries WHERE {PREV_WINDOW}", days=days)
    traffic = one(
        conn,
        f"""SELECT count(*) FILTER (WHERE event_type = 'page_view')::int AS page_views,
                   count(DISTINCT session_id) FILTER (WHERE event_type = 'page_view')::int AS sessions,
                   count(*) FILTER (WHERE event_type = 'project_view')::int AS project_views
            FROM analytics_events WHERE {WINDOW}""",
        days=days,
    )
    open_budgets = rows(
        conn,
        "SELECT budget_range, count(*)::int AS n FROM enquiries WHERE status = ANY(:open) GROUP BY budget_range",
        open=list(OPEN_STATUSES),
    )
    pipeline_value = sum(budget_midpoint(r["budget_range"]) * r["n"] for r in open_budgets)

    enquiries = cur.get("enquiries", 0)
    return {
        "window_days": days,
        "enquiries": enquiries,
        "enquiries_previous_period": prev.get("enquiries", 0),
        "enquiries_change_pct": _pct(enquiries - prev.get("enquiries", 0), prev.get("enquiries", 0)),
        "completed": cur.get("completed", 0),
        "rejected": cur.get("rejected", 0),
        "win_rate_pct": _pct(cur.get("completed", 0), enquiries),
        "high_priority": cur.get("high_priority", 0),
        "consultations_requested": cur.get("consultations", 0),
        "avg_lead_score": float(cur["avg_lead_score"]) if cur.get("avg_lead_score") is not None else None,
        "unscored": cur.get("unscored", 0),
        "open_pipeline_value_inr": pipeline_value,
        "page_views": traffic.get("page_views", 0),
        "sessions": traffic.get("sessions", 0),
        "project_views": traffic.get("project_views", 0),
        "visit_to_enquiry_pct": _pct(enquiries, traffic.get("sessions", 0)),
    }


def funnel(conn: Connection, days: int) -> dict[str, Any]:
    ev = one(
        conn,
        f"""SELECT count(DISTINCT session_id) FILTER (WHERE event_type = 'page_view')::int AS visitors,
                   count(DISTINCT session_id) FILTER (WHERE event_type = 'project_view')::int AS viewed_project,
                   count(DISTINCT session_id) FILTER (WHERE event_type = 'enquiry_started')::int AS started_enquiry
            FROM analytics_events WHERE {WINDOW}""",
        days=days,
    )
    # "Reached" a stage = current status or any past status at/after that stage.
    reached = one(
        conn,
        f"""WITH e AS (SELECT id, status FROM enquiries WHERE {WINDOW}),
                 h AS (SELECT DISTINCT enquiry_id, to_status FROM enquiry_status_history WHERE enquiry_id IN (SELECT id FROM e))
            SELECT count(*)::int AS submitted,
                   count(*) FILTER (WHERE status IN ('contacted','consultation_scheduled','in_progress','completed')
                                    OR EXISTS (SELECT 1 FROM h WHERE h.enquiry_id = e.id AND h.to_status IN ('contacted','consultation_scheduled','in_progress','completed')))::int AS contacted,
                   count(*) FILTER (WHERE status IN ('consultation_scheduled','in_progress','completed')
                                    OR EXISTS (SELECT 1 FROM h WHERE h.enquiry_id = e.id AND h.to_status IN ('consultation_scheduled','in_progress','completed')))::int AS consultation,
                   count(*) FILTER (WHERE status IN ('in_progress','completed')
                                    OR EXISTS (SELECT 1 FROM h WHERE h.enquiry_id = e.id AND h.to_status IN ('in_progress','completed')))::int AS in_progress,
                   count(*) FILTER (WHERE status = 'completed')::int AS completed
            FROM e""",
        days=days,
    )
    steps = [
        ("visitors", "Website visits", ev.get("visitors", 0)),
        ("viewed_project", "Viewed a project", ev.get("viewed_project", 0)),
        ("started_enquiry", "Started an enquiry", ev.get("started_enquiry", 0)),
        ("submitted", "Submitted an enquiry", reached.get("submitted", 0)),
        ("contacted", "Contacted", reached.get("contacted", 0)),
        ("consultation", "Consultation scheduled", reached.get("consultation", 0)),
        ("in_progress", "Project in progress", reached.get("in_progress", 0)),
        ("completed", "Completed", reached.get("completed", 0)),
    ]
    out = []
    prev_n: int | None = None
    for key, label, n in steps:
        out.append({"key": key, "label": label, "count": n, "from_previous_pct": _pct(n, prev_n) if prev_n is not None else None})
        prev_n = n
    return {"window_days": days, "steps": out}


def budgets(conn: Connection, days: int) -> dict[str, Any]:
    data = {
        r["budget_range"]: r
        for r in rows(
            conn,
            f"""SELECT budget_range, count(*)::int AS enquiries,
                       count(*) FILTER (WHERE status = 'completed')::int AS completed,
                       count(*) FILTER (WHERE status = ANY(:open))::int AS open,
                       round(avg(lead_score)::numeric, 1) AS avg_lead_score
                FROM enquiries WHERE {WINDOW} GROUP BY budget_range""",
            days=days,
            open=list(OPEN_STATUSES),
        )
    }
    total = sum(r["enquiries"] for r in data.values())
    bands = []
    for b in BUDGET_ORDER:
        r = data.get(b, {})
        n = r.get("enquiries", 0)
        bands.append(
            {
                "budget_range": b,
                "label": BUDGET_LABELS[b],
                "enquiries": n,
                "share_pct": _pct(n, total) or 0.0,
                "completed": r.get("completed", 0),
                "win_rate_pct": _pct(r.get("completed", 0), n),
                "avg_lead_score": float(r["avg_lead_score"]) if r.get("avg_lead_score") is not None else None,
                "open_pipeline_value_inr": budget_midpoint(b) * r.get("open", 0),
            }
        )
    insight = "No enquiries in this period yet."
    if total:
        best = max(b["enquiries"] for b in bands)
        leaders = [b for b in bands if b["enquiries"] == best]
        if len(leaders) == 1:
            insight = f"Most enquiries ({leaders[0]['share_pct']}%) fall in the {leaders[0]['label']} band."
        else:
            names = ", ".join(b["label"] for b in leaders[:-1]) + f" and {leaders[-1]['label']}"
            insight = f"Enquiries are spread evenly across {names} ({leaders[0]['share_pct']}% each)."
        premium = sum(b["enquiries"] for b in bands if b["budget_range"] in ("20_40l", "40_75l", "75l_plus"))
        insight += f" {_pct(premium, total)}% have budgets of ₹20 Lakhs or more."
    return {"window_days": days, "total": total, "bands": bands, "insight": insight}


def trends(conn: Connection, days: int) -> dict[str, Any]:
    weeks = rows(
        conn,
        """WITH w AS (
             SELECT generate_series(date_trunc('week', now() - make_interval(days => :days)), date_trunc('week', now()), interval '1 week') AS week
           )
           SELECT w.week::date AS week,
                  (SELECT count(*) FROM enquiries e WHERE date_trunc('week', e.created_at) = w.week)::int AS enquiries,
                  (SELECT count(*) FROM enquiries e WHERE date_trunc('week', e.created_at) = w.week AND e.priority = 'high')::int AS high_priority,
                  (SELECT count(*) FROM analytics_events a WHERE a.event_type = 'page_view' AND date_trunc('week', a.created_at) = w.week)::int AS page_views,
                  (SELECT count(DISTINCT a.session_id) FROM analytics_events a WHERE a.event_type = 'page_view' AND date_trunc('week', a.created_at) = w.week)::int AS sessions
           FROM w ORDER BY w.week""",
        days=days,
    )
    for w in weeks:
        if isinstance(w["week"], date):
            w["week"] = w["week"].isoformat()
    return {"window_days": days, "interval": "week", "series": weeks}


def leads(conn: Connection, days: int) -> dict[str, Any]:
    def group(col: str, limit: int = 10) -> list[dict[str, Any]]:
        # `col` is one of a fixed set of column expressions below — never user input.
        return rows(
            conn,
            f"""SELECT {col} AS key, count(*)::int AS enquiries, round(avg(lead_score)::numeric, 1) AS avg_lead_score,
                       count(*) FILTER (WHERE status = 'completed')::int AS completed
                FROM enquiries WHERE {WINDOW} GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT {int(limit)}""",
            days=days,
        )

    def clean(rs: list[dict[str, Any]]) -> list[dict[str, Any]]:
        for r in rs:
            r["avg_lead_score"] = float(r["avg_lead_score"]) if r["avg_lead_score"] is not None else None
            r["key"] = r["key"] if r["key"] is not None else "Unscored"
        return rs

    priority = clean(group("coalesce(priority, 'unscored')"))
    order = {"high": 0, "medium": 1, "low": 2, "unscored": 3}
    priority.sort(key=lambda r: order.get(r["key"], 9))
    return {
        "window_days": days,
        "by_priority": priority,
        "by_category": clean(group("category")),
        "by_property_type": clean(group("property_type")),
        "by_style": clean(group("preferred_style")),
        "by_timeline": clean(group("timeline")),
        "top_locations": clean(group("trim(split_part(project_location, ',', -1))", 8)),
        "score_distribution": rows(
            conn,
            f"""SELECT width_bucket(lead_score, 0, 100, 10) AS bucket, count(*)::int AS enquiries
                FROM enquiries WHERE {WINDOW} AND lead_score IS NOT NULL GROUP BY 1 ORDER BY 1""",
            days=days,
        ),
    }


def traffic(conn: Connection, days: int) -> dict[str, Any]:
    return {
        "window_days": days,
        "top_pages": rows(
            conn,
            f"""SELECT path, count(*)::int AS views, count(DISTINCT session_id)::int AS sessions
                FROM analytics_events WHERE event_type = 'page_view' AND {WINDOW} AND path IS NOT NULL
                GROUP BY path ORDER BY views DESC LIMIT 10""",
            days=days,
        ),
        "top_projects": rows(
            conn,
            f"""SELECT a.entity_id AS slug, coalesce(p.title, a.entity_id) AS title, count(*)::int AS views
                FROM analytics_events a LEFT JOIN projects p ON p.slug = a.entity_id
                WHERE a.event_type = 'project_view' AND a.{WINDOW}
                GROUP BY a.entity_id, p.title ORDER BY views DESC LIMIT 8""",
            days=days,
        ),
        "devices": rows(
            conn,
            f"""SELECT coalesce(device, 'unknown') AS device, count(DISTINCT session_id)::int AS sessions
                FROM analytics_events WHERE event_type = 'page_view' AND {WINDOW} GROUP BY 1 ORDER BY 2 DESC""",
            days=days,
        ),
        "referrers": rows(
            conn,
            f"""SELECT coalesce(referrer, 'Direct / none') AS referrer, count(DISTINCT session_id)::int AS sessions
                FROM analytics_events WHERE event_type = 'page_view' AND {WINDOW} GROUP BY 1 ORDER BY 2 DESC LIMIT 8""",
            days=days,
        ),
        "interactions": rows(
            conn,
            f"""SELECT event_type, count(*)::int AS events FROM analytics_events
                WHERE event_type IN ('cta_click', 'whatsapp_click', 'filter_used', 'enquiry_started') AND {WINDOW}
                GROUP BY 1 ORDER BY 2 DESC""",
            days=days,
        ),
    }


REPORTS = {"summary": summary, "funnel": funnel, "budgets": budgets, "trends": trends, "leads": leads, "traffic": traffic}
