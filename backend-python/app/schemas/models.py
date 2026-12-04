"""Pydantic request/response models — the documented contract with the Node API (docs/intelligence-api.md)."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

BudgetRange = Literal["below_5l", "5_10l", "10_20l", "20_40l", "40_75l", "75l_plus"]
Timeline = Literal["immediately", "1_3_months", "3_6_months", "6_plus_months", "exploring"]
Priority = Literal["high", "medium", "low"]


class EnquiryIn(BaseModel):
    """An enquiry as stored by Node (snake_case, as sent by backend-node/src/services/intelligence.ts)."""

    model_config = ConfigDict(extra="ignore")

    id: int | None = None
    property_type: str = Field(max_length=80)
    property_size_sqft: int = Field(ge=1, le=5_000_000)
    preferred_style: str = Field(max_length=80)
    budget_range: BudgetRange
    timeline: Timeline
    description: str | None = Field(default=None, max_length=5000)
    consultation_requested: bool = False
    project_location: str | None = Field(default=None, max_length=200)
    service_slug: str | None = Field(default=None, max_length=80)


class BudgetInsight(BaseModel):
    budget_label: str
    budget_midpoint_inr: int
    scope: Literal["full_property", "single_room", "advisory"]
    estimated_requirement_inr: int
    rate_per_sqft_inr: int | None
    adequacy_ratio: float
    fit: Literal["comfortable", "well_matched", "tight", "under_scoped"]
    note: str


class StyleSuggestion(BaseModel):
    style: str
    description: str
    palette: list[str]
    materials: list[str]
    reason: str


class EnquiryInsights(BaseModel):
    summary: str
    reasons: list[str]
    score_breakdown: dict[str, int]
    budget: BudgetInsight
    recommended_styles: list[str]
    style_details: list[StyleSuggestion]
    suggested_services: list[str]
    next_action: str


class EnquiryScore(BaseModel):
    category: str
    budget_tier: str
    lead_score: int = Field(ge=0, le=100)
    priority: Priority
    insights: EnquiryInsights


class ProjectRecommendation(BaseModel):
    slug: str
    title: str
    category: str
    location: str
    year: int
    cover_url: str | None
    cover_alt: str | None
    score: float
    reason: str


class RecommendationsOut(BaseModel):
    styles: list[StyleSuggestion]
    projects: list[ProjectRecommendation]
