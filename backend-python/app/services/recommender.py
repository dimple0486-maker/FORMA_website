"""Portfolio project recommendations for a client brief."""

from sqlalchemy.engine import Connection

from ..core.db import rows
from ..schemas.models import ProjectRecommendation
from .knowledge import BUDGET_ORDER, PROPERTY_TO_CATEGORIES, STYLES, budget_midpoint, has_word

PROJECTS_SQL = """
SELECT p.slug, p.title, c.slug AS category_slug, c.name AS category_name, p.location, p.year, p.area_sqft, p.featured,
       lower(p.summary || ' ' || p.description || ' ' || p.concept || ' ' || array_to_string(p.materials, ' ')) AS text,
       (SELECT i.url FROM project_images i WHERE i.project_id = p.id ORDER BY i.sort_order, i.id LIMIT 1) AS cover_url,
       (SELECT i.alt FROM project_images i WHERE i.project_id = p.id ORDER BY i.sort_order, i.id LIMIT 1) AS cover_alt
FROM projects p JOIN categories c ON c.id = p.category_id
WHERE p.status = 'published'
"""


def recommend_projects(conn: Connection, *, style: str | None, budget: str | None, property_type: str | None, size_sqft: int | None = None, limit: int = 3) -> list[ProjectRecommendation]:
    """Rank published projects by relevance to a brief.

    Signals: category affinity with the property type, overlap between the
    preferred style's vocabulary and the project's materials/description,
    similarity of scale, and a small boost for featured work.
    """
    projects = rows(conn, PROJECTS_SQL)
    affinity = PROPERTY_TO_CATEGORIES.get(property_type or "", {})
    style_profile = STYLES.get(style or "")
    related_keywords = {k for r in (style_profile.related if style_profile else []) for k in STYLES[r].keywords}
    budget_rank = BUDGET_ORDER.index(budget) if budget in BUDGET_ORDER else None

    scored: list[ProjectRecommendation] = []
    for p in projects:
        score = 0.0
        why: list[str] = []

        cat = affinity.get(p["category_slug"], 0.0)
        if cat:
            score += cat
            why.append(f"a {p['category_name'].lower()} project")

        if style_profile:
            hits = [k for k in style_profile.keywords if has_word(p["text"], k)]
            if hits:
                score += min(3.0, 1.0 * len(hits))
                why.append(f"{style_profile.name.lower()} materials ({', '.join(hits[:2])})")
            else:
                rel = sum(1 for k in related_keywords if has_word(p["text"], k))
                score += min(1.0, 0.3 * rel)

        area = p["area_sqft"]
        if size_sqft and area:
            ratio = min(area, size_sqft) / max(area, size_sqft)
            score += 1.5 * ratio
            if ratio > 0.6:
                why.append("a similar scale")
        elif budget_rank is not None and area:
            # Without a size, use budget as a proxy for scale (~₹3,000/sq ft).
            implied = budget_midpoint(BUDGET_ORDER[budget_rank]) / 3000
            score += 1.0 * min(area, implied) / max(area, implied)

        if p["featured"]:
            score += 0.5

        if score <= 0:
            continue
        reason = "Shown because it is " + (" with ".join(why[:2]) if why else "one of our most representative projects") + "."
        scored.append(
            ProjectRecommendation(
                slug=p["slug"],
                title=p["title"],
                category=p["category_name"],
                location=p["location"],
                year=p["year"],
                cover_url=p["cover_url"],
                cover_alt=p["cover_alt"],
                score=round(score, 2),
                reason=reason,
            )
        )

    scored.sort(key=lambda r: (-r.score, r.title))
    if not scored:  # still give the client something relevant to look at
        fallback = sorted(projects, key=lambda p: (not p["featured"], p["title"]))[:limit]
        return [
            ProjectRecommendation(
                slug=p["slug"], title=p["title"], category=p["category_name"], location=p["location"], year=p["year"],
                cover_url=p["cover_url"], cover_alt=p["cover_alt"], score=0.0, reason="One of our featured projects.",
            )
            for p in fallback
        ]
    return scored[:limit]
