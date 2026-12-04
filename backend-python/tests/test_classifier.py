"""Unit tests for scoring, categorisation, budget insights and style recommendations."""

import pytest

from app.schemas.models import EnquiryIn
from app.services.classifier import budget_insight, categorise, score_enquiry
from app.services.knowledge import has_word
from app.services.styles import recommend_styles


def enquiry(**kw) -> EnquiryIn:
    base = dict(
        property_type="Apartment",
        property_size_sqft=1800,
        preferred_style="Japandi",
        budget_range="20_40l",
        timeline="1_3_months",
        description="",
        consultation_requested=False,
        project_location="Indiranagar, Bengaluru",
        service_slug=None,
    )
    base.update(kw)
    return EnquiryIn(**base)


def test_score_is_bounded_and_breakdown_adds_up():
    s = score_enquiry(enquiry())
    assert 0 <= s.lead_score <= 100
    assert s.lead_score == sum(s.insights.score_breakdown.values())
    assert len(s.insights.reasons) >= 5


def test_strong_lead_is_high_priority():
    s = score_enquiry(
        enquiry(
            property_type="Villa", property_size_sqft=5000, budget_range="75l_plus", timeline="1_3_months",
            consultation_requested=True, description="A " * 80,
        )
    )
    assert s.priority == "high"
    assert s.lead_score >= 85
    assert s.category == "Villa"
    assert s.budget_tier == "ultra_luxury"


def test_under_scoped_exploring_lead_is_low_priority_with_phasing_advice():
    s = score_enquiry(enquiry(property_type="Villa", property_size_sqft=6000, budget_range="5_10l", timeline="exploring"))
    assert s.priority == "low"
    assert s.insights.budget.fit == "under_scoped"
    assert "phased" in s.insights.next_action.lower()
    assert "space-planning" in s.insights.suggested_services


@pytest.mark.parametrize(
    ("kw", "expected"),
    [
        ({"property_type": "Hospitality (Hotel, Restaurant, Café)"}, "Hospitality"),
        ({"property_type": "Office / Workspace"}, "Commercial"),
        ({"property_type": "Retail / Showroom"}, "Commercial"),
        ({"service_slug": "kitchen-design"}, "Room Design"),
        ({"service_slug": "3d-visualization"}, "Design Advisory"),
        ({"property_type": "Penthouse"}, "Luxury Residential"),
        ({"budget_range": "40_75l"}, "Luxury Residential"),
        ({}, "Residential — Full Home"),
    ],
)
def test_categories(kw, expected):
    assert categorise(enquiry(**kw)) == expected


def test_single_room_budget_uses_room_scope_not_area():
    b = budget_insight(enquiry(service_slug="kitchen-design", budget_range="5_10l", property_size_sqft=3000))
    assert b.scope == "single_room"
    assert b.rate_per_sqft_inr is None
    assert b.fit in ("well_matched", "comfortable")


def test_full_property_budget_rate_per_sqft():
    b = budget_insight(enquiry(budget_range="40_75l", property_size_sqft=1500))
    assert b.scope == "full_property"
    assert b.rate_per_sqft_inr == round(5_750_000 / 1500)
    assert b.fit == "comfortable"


def test_links_in_description_are_penalised():
    clean = score_enquiry(enquiry(description="We would love a calm, warm three bedroom home."))
    spammy = score_enquiry(enquiry(description="Cheap backlinks http://spam.example buy now please visit"))
    assert spammy.lead_score < clean.lead_score
    assert any("spam" in r for r in spammy.insights.reasons)


def test_preferred_style_is_honoured_first():
    styles = recommend_styles("Industrial", "Apartment", "20_40l")
    assert styles[0].style == "Industrial"
    assert len(styles) == 3
    assert len({s.style for s in styles}) == 3


def test_unsure_style_uses_description_words():
    styles = recommend_styles("Not sure yet — guide me", "Apartment", "10_20l", "Lots of exposed concrete and steel please")
    assert styles[0].style == "Industrial"


def test_unsure_style_for_hospitality():
    styles = recommend_styles("Not sure yet — guide me", "Hospitality (Hotel, Restaurant, Café)", "40_75l")
    assert styles[0].style == "Wabi-sabi"


def test_whole_word_matching():
    assert has_word("warm oak floors", "oak")
    assert not has_word("below the window", "low")
    assert has_word("hand-troweled lime walls", "hand-troweled")
