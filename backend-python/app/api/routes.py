"""HTTP routes (all under /v1, all require the service key)."""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.engine import Connection

from ..core.db import get_conn
from ..core.security import require_service_key
from ..schemas.models import EnquiryIn, EnquiryScore, RecommendationsOut, StyleSuggestion
from ..services import analytics
from ..services.classifier import score_enquiry
from ..services.knowledge import BUDGET_ORDER
from ..services.recommender import recommend_projects
from ..services.styles import recommend_styles

router = APIRouter(prefix="/v1", dependencies=[Depends(require_service_key)])
Conn = Annotated[Connection, Depends(get_conn)]
Days = Annotated[int, Query(ge=7, le=730)]


@router.post("/enquiries/score", response_model=EnquiryScore, tags=["enquiries"])
def score(enquiry: EnquiryIn) -> EnquiryScore:
    """Categorise an enquiry, assess its budget, score and prioritise the lead."""
    return score_enquiry(enquiry)


@router.get("/recommendations/styles", response_model=list[StyleSuggestion], tags=["recommendations"])
def styles(
    style: Annotated[str | None, Query(max_length=80)] = None,
    property_type: Annotated[str | None, Query(max_length=80)] = None,
    budget: Annotated[str | None, Query(max_length=20)] = None,
    description: Annotated[str | None, Query(max_length=1000)] = None,
) -> list[StyleSuggestion]:
    return recommend_styles(style, property_type, budget if budget in BUDGET_ORDER else None, description)


@router.get("/recommendations/projects", response_model=RecommendationsOut, tags=["recommendations"])
def projects(
    conn: Conn,
    style: Annotated[str | None, Query(max_length=80)] = None,
    property_type: Annotated[str | None, Query(max_length=80)] = None,
    budget: Annotated[str | None, Query(max_length=20)] = None,
    size_sqft: Annotated[int | None, Query(ge=50, le=500_000)] = None,
    limit: Annotated[int, Query(ge=1, le=6)] = 3,
) -> RecommendationsOut:
    b = budget if budget in BUDGET_ORDER else None
    return RecommendationsOut(
        styles=recommend_styles(style, property_type, b),
        projects=recommend_projects(conn, style=style, budget=b, property_type=property_type, size_sqft=size_sqft, limit=limit),
    )


@router.get("/analytics/{report}", tags=["analytics"])
def report(report: Literal["summary", "funnel", "budgets", "trends", "leads", "traffic"], conn: Conn, days: Days = 90) -> dict[str, Any]:
    return analytics.REPORTS[report](conn, days)
