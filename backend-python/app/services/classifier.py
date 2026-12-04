"""Enquiry categorisation, budget insights and lead prioritisation.

A transparent, rules-based model: every point awarded is explained in
`insights.reasons`, so the studio can see *why* a lead is high or low priority.
Score (0–100) = budget level (30) + budget fit (20) + timeline (15)
               + engagement (15) + property (12) + style clarity (8).
"""

import re

from ..schemas.models import BudgetInsight, EnquiryIn, EnquiryInsights, EnquiryScore
from .knowledge import (
    ADVISORY_SERVICES,
    BUDGET_LABELS,
    BUDGET_POINTS,
    BUDGET_TIER,
    MIN_RATE_PER_SQFT,
    PROPERTY_VALUE,
    ROOM_SCOPE_COST,
    SINGLE_ROOM_SERVICES,
    STYLES,
    TIMELINE_LABELS,
    TIMELINE_POINTS,
    UNSURE_STYLE,
    budget_midpoint,
)
from .styles import recommend_styles

HIGH_THRESHOLD = 70
MEDIUM_THRESHOLD = 45

_URL = re.compile(r"https?://|www\.", re.I)
_SERVICE_KEYWORDS: dict[str, tuple[str, ...]] = {
    "kitchen-design": ("kitchen", "modular", "island", "pantry"),
    "bathroom-design": ("bathroom", "bath ", "washroom", "toilet", "shower"),
    "bedroom-design": ("bedroom", "wardrobe", "master suite"),
    "living-room-design": ("living room", "lounge", "drawing room", "family room"),
    "space-planning": ("layout", "space planning", "open plan", "renovat"),
    "3d-visualization": ("3d", "render", "visuali"),
    "furniture-material-selection": ("furniture", "sofa", "material", "furnish"),
    "turnkey-interior-solutions": ("turnkey", "end to end", "end-to-end", "complete", "execution"),
    "office-interiors": ("office", "workspace", "co-working", "studio space"),
}


def fmt_inr(v: float) -> str:
    if v >= 10_000_000:
        return f"₹{v / 10_000_000:.1f} Cr"
    if v >= 100_000:
        return f"₹{v / 100_000:.1f}L"
    return f"₹{v:,.0f}"


def categorise(e: EnquiryIn) -> str:
    pt = e.property_type
    if pt.startswith("Hospitality"):
        return "Hospitality"
    if pt.startswith("Office") or pt.startswith("Retail"):
        return "Commercial"
    if e.service_slug in SINGLE_ROOM_SERVICES:
        return "Room Design"
    if e.service_slug in ADVISORY_SERVICES:
        return "Design Advisory"
    if pt == "Villa":
        return "Villa"
    if pt == "Penthouse" or (pt == "Apartment" and e.budget_range in ("40_75l", "75l_plus")):
        return "Luxury Residential"
    return "Residential — Full Home"


def budget_insight(e: EnquiryIn) -> BudgetInsight:
    mid = budget_midpoint(e.budget_range)
    label = BUDGET_LABELS[e.budget_range]
    if e.service_slug in SINGLE_ROOM_SERVICES or e.service_slug in ADVISORY_SERVICES:
        scope = "single_room" if e.service_slug in SINGLE_ROOM_SERVICES else "advisory"
        need = ROOM_SCOPE_COST.get(e.service_slug or "", 5 * 100_000)
        rate = None
    else:
        scope = "full_property"
        rate_needed = MIN_RATE_PER_SQFT.get(e.property_type, 2200)
        need = e.property_size_sqft * rate_needed
        rate = round(mid / e.property_size_sqft)
    ratio = round(mid / need, 2) if need else 1.0

    if ratio >= 1.5:
        fit, note = "comfortable", f"{label} comfortably covers this scope — room for bespoke joinery, stone and lighting."
    elif ratio >= 0.9:
        fit, note = "well_matched", f"{label} is well matched to the scope."
    elif ratio >= 0.55:
        fit, note = "tight", f"{label} is tight for the full scope; prioritising key rooms or phasing would keep quality high."
    else:
        fit, note = "under_scoped", (
            f"{label} is below what a complete design-led fit-out of this size typically needs (≈{fmt_inr(need)}). "
            "Suggest a phased plan, a single-room commission or design-only services."
        )
    if rate is not None:
        note += f" (≈{fmt_inr(rate)}/sq ft against a ≈{fmt_inr(MIN_RATE_PER_SQFT.get(e.property_type, 2200))}/sq ft benchmark.)"
    return BudgetInsight(
        budget_label=label,
        budget_midpoint_inr=mid,
        scope=scope,  # type: ignore[arg-type]
        estimated_requirement_inr=int(need),
        rate_per_sqft_inr=rate,
        adequacy_ratio=ratio,
        fit=fit,  # type: ignore[arg-type]
        note=note,
    )


def suggest_services(e: EnquiryIn, budget: BudgetInsight) -> list[str]:
    text = (e.description or "").lower()
    out: list[str] = []
    if e.service_slug:
        out.append(e.service_slug)
    for slug, words in _SERVICE_KEYWORDS.items():
        if any(w in text for w in words) and slug not in out:
            out.append(slug)
    if e.property_type.startswith("Office") and "office-interiors" not in out:
        out.append("office-interiors")
    if budget.scope == "full_property":
        main = "turnkey-interior-solutions" if e.budget_range in ("20_40l", "40_75l", "75l_plus") else "complete-home-interiors"
        if main not in out:
            out.append(main)
    if e.preferred_style == UNSURE_STYLE and "3d-visualization" not in out:
        out.append("3d-visualization")
    if budget.fit in ("tight", "under_scoped") and "space-planning" not in out:
        out.append("space-planning")
    return out[:4]


def score_enquiry(e: EnquiryIn) -> EnquiryScore:
    budget = budget_insight(e)
    reasons: list[str] = []
    breakdown: dict[str, int] = {}

    # 1 · Budget level (30)
    breakdown["budget_level"] = BUDGET_POINTS[e.budget_range]
    reasons.append(f"Budget {BUDGET_LABELS[e.budget_range]} (+{breakdown['budget_level']}).")

    # 2 · Budget fit (20)
    fit_pts = {"comfortable": 20, "well_matched": 17, "tight": 9, "under_scoped": 2}[budget.fit]
    breakdown["budget_fit"] = fit_pts
    reasons.append(f"Budget fit is {budget.fit.replace('_', ' ')} for the scope (+{fit_pts}).")

    # 3 · Timeline (15)
    breakdown["timeline"] = TIMELINE_POINTS[e.timeline]
    reasons.append(f"Wants to start {TIMELINE_LABELS[e.timeline]} (+{breakdown['timeline']}).")

    # 4 · Engagement (15)
    desc = (e.description or "").strip()
    engagement = 0
    if e.consultation_requested:
        engagement += 8
        reasons.append("Requested a consultation (+8).")
    if len(desc) >= 120:
        engagement += 7
        reasons.append("Wrote a detailed brief (+7).")
    elif len(desc) >= 30:
        engagement += 4
        reasons.append("Included a short brief (+4).")
    if desc and _URL.search(desc):
        engagement -= 10
        reasons.append("Brief contains links — check for spam (−10).")
    breakdown["engagement"] = engagement

    # 5 · Property (12)
    breakdown["property"] = PROPERTY_VALUE.get(e.property_type, 4)
    reasons.append(f"{e.property_type} of {e.property_size_sqft:,} sq ft (+{breakdown['property']}).")

    # 6 · Style clarity (8)
    style_pts = 8 if e.preferred_style in STYLES else 5
    breakdown["style_clarity"] = style_pts
    if e.preferred_style == UNSURE_STYLE:
        reasons.append("Open to style guidance — a chance to lead the concept (+5).")
    else:
        reasons.append(f"Clear style direction: {e.preferred_style} (+8).")

    score = max(0, min(100, sum(breakdown.values())))
    priority = "high" if score >= HIGH_THRESHOLD else "medium" if score >= MEDIUM_THRESHOLD else "low"

    styles = recommend_styles(e.preferred_style, e.property_type, e.budget_range, e.description)
    services = suggest_services(e, budget)
    category = categorise(e)
    where = f" in {e.project_location}" if e.project_location else ""
    summary = (
        f"{category}: {e.property_type.lower()} of {e.property_size_sqft:,} sq ft{where}, "
        f"{BUDGET_LABELS[e.budget_range]}, starting {TIMELINE_LABELS[e.timeline]}. {budget.note}"
    )
    next_action = {
        "high": "Call within 24 hours and offer a site visit or studio consultation.",
        "medium": "Reply within one working day with two or three relevant portfolio projects and a call slot.",
        "low": "Send a warm reply with indicative pricing, the process page and design-only options.",
    }[priority]
    if budget.fit == "under_scoped":
        next_action += " Discuss a phased or single-room scope."

    return EnquiryScore(
        category=category,
        budget_tier=BUDGET_TIER[e.budget_range],
        lead_score=score,
        priority=priority,  # type: ignore[arg-type]
        insights=EnquiryInsights(
            summary=summary,
            reasons=reasons,
            score_breakdown=breakdown,
            budget=budget,
            recommended_styles=[s.style for s in styles],
            style_details=styles,
            suggested_services=services,
            next_action=next_action,
        ),
    )
