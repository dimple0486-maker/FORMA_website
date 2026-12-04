"""Studio domain knowledge used by the scoring and recommendation engines.

Figures are indicative 2026 Indian market benchmarks for design-led interiors
(design + execution, excluding loose luxury furniture and art). They are kept
in one place so the studio can tune them without touching the logic.
"""

from dataclasses import dataclass, field

LAKH = 100_000

# Budget enum → (low, high) in INR. `high` of the open-ended band is a working assumption.
BUDGET_BANDS: dict[str, tuple[int, int]] = {
    "below_5l": (0, 5 * LAKH),
    "5_10l": (5 * LAKH, 10 * LAKH),
    "10_20l": (10 * LAKH, 20 * LAKH),
    "20_40l": (20 * LAKH, 40 * LAKH),
    "40_75l": (40 * LAKH, 75 * LAKH),
    "75l_plus": (75 * LAKH, 150 * LAKH),
}

BUDGET_LABELS: dict[str, str] = {
    "below_5l": "Below ₹5 Lakhs",
    "5_10l": "₹5–10 Lakhs",
    "10_20l": "₹10–20 Lakhs",
    "20_40l": "₹20–40 Lakhs",
    "40_75l": "₹40–75 Lakhs",
    "75l_plus": "₹75 Lakhs+",
}

BUDGET_ORDER = list(BUDGET_BANDS)

# Budget tier — used for routing and reporting.
BUDGET_TIER: dict[str, str] = {
    "below_5l": "entry",
    "5_10l": "entry",
    "10_20l": "mid",
    "20_40l": "premium",
    "40_75l": "luxury",
    "75l_plus": "ultra_luxury",
}


def budget_midpoint(budget: str) -> int:
    lo, hi = BUDGET_BANDS[budget]
    if budget == "below_5l":
        return int(3.5 * LAKH)
    if budget == "75l_plus":
        return 100 * LAKH
    return (lo + hi) // 2


# Minimum ₹/sq ft FORMA considers workable for a complete, design-led fit-out.
MIN_RATE_PER_SQFT: dict[str, int] = {
    "Apartment": 2200,
    "Independent House": 2400,
    "Villa": 2800,
    "Penthouse": 3000,
    "Office / Workspace": 1800,
    "Retail / Showroom": 2200,
    "Hospitality (Hotel, Restaurant, Café)": 3000,
    "Other": 2200,
}

# Typical studio fee+execution envelope for single-room commissions (INR).
ROOM_SCOPE_COST: dict[str, int] = {
    "kitchen-design": 7 * LAKH,
    "bathroom-design": 4 * LAKH,
    "bedroom-design": 5 * LAKH,
    "living-room-design": 6 * LAKH,
    "3d-visualization": 1 * LAKH,
    "space-planning": 1 * LAKH,
    "furniture-material-selection": 3 * LAKH,
}

SINGLE_ROOM_SERVICES = {"kitchen-design", "bathroom-design", "bedroom-design", "living-room-design"}
ADVISORY_SERVICES = {"3d-visualization", "space-planning", "furniture-material-selection"}

PROPERTY_VALUE: dict[str, int] = {
    "Villa": 12,
    "Penthouse": 12,
    "Hospitality (Hotel, Restaurant, Café)": 12,
    "Independent House": 10,
    "Office / Workspace": 9,
    "Apartment": 8,
    "Retail / Showroom": 8,
    "Other": 4,
}

TIMELINE_POINTS: dict[str, int] = {
    "1_3_months": 15,
    "immediately": 14,
    "3_6_months": 10,
    "6_plus_months": 5,
    "exploring": 2,
}

TIMELINE_LABELS: dict[str, str] = {
    "immediately": "immediately",
    "1_3_months": "within 1–3 months",
    "3_6_months": "within 3–6 months",
    "6_plus_months": "in 6+ months",
    "exploring": "with no fixed timeline",
}

BUDGET_POINTS: dict[str, int] = {
    "below_5l": 4,
    "5_10l": 9,
    "10_20l": 15,
    "20_40l": 21,
    "40_75l": 26,
    "75l_plus": 30,
}

# Category slugs in the portfolio that are relevant to each property type.
PROPERTY_TO_CATEGORIES: dict[str, dict[str, float]] = {
    "Apartment": {"luxury-apartments": 3, "residential": 2.5, "minimalist": 2},
    "Penthouse": {"luxury-apartments": 3, "villas": 2, "minimalist": 1.5},
    "Independent House": {"residential": 3, "villas": 2, "minimalist": 1.5},
    "Villa": {"villas": 3, "residential": 2, "luxury-apartments": 1},
    "Office / Workspace": {"commercial": 3, "minimalist": 1},
    "Retail / Showroom": {"commercial": 3, "hospitality": 1.5},
    "Hospitality (Hotel, Restaurant, Café)": {"hospitality": 3, "commercial": 1.5},
    "Other": {"residential": 1, "minimalist": 1},
}


@dataclass(frozen=True)
class StyleProfile:
    name: str
    description: str
    palette: list[str]
    materials: list[str]
    keywords: list[str]
    related: list[str] = field(default_factory=list)


STYLES: dict[str, StyleProfile] = {
    "Warm Minimalist": StyleProfile(
        "Warm Minimalist",
        "Calm, pared-back rooms softened with natural textures and warm light.",
        ["ivory", "sand", "oat", "warm white"],
        ["lime plaster", "oak", "linen", "travertine"],
        ["linen", "oak", "plaster", "lime", "travertine", "calm", "soft", "warm", "pale"],
        ["Japandi", "Wabi-sabi", "Contemporary"],
    ),
    "Contemporary": StyleProfile(
        "Contemporary",
        "Clean architectural lines, generous glazing and confident material contrasts.",
        ["stone grey", "ivory", "graphite"],
        ["marble", "glass", "brushed metal", "large-format stone"],
        ["glass", "marble", "glazed", "concrete", "steel", "facade", "view", "architectural"],
        ["Warm Minimalist", "Modern Classic", "Industrial"],
    ),
    "Japandi": StyleProfile(
        "Japandi",
        "Japanese restraint meets Scandinavian warmth — low, light and crafted.",
        ["rice white", "clay", "charcoal", "pale oak"],
        ["pale oak", "paper", "rattan", "linen", "clay"],
        ["oak", "rattan", "linen", "low", "clay", "paper", "crafted", "japandi"],
        ["Warm Minimalist", "Wabi-sabi"],
    ),
    "Modern Classic": StyleProfile(
        "Modern Classic",
        "Proportioned, elegant rooms with mouldings, rich textiles and quiet luxury.",
        ["cream", "taupe", "bronze", "deep green"],
        ["panelled joinery", "marble", "velvet", "brass"],
        ["panelled", "brass", "bronze", "marble", "velvet", "arched", "classic", "persian"],
        ["Contemporary", "Warm Minimalist"],
    ),
    "Industrial": StyleProfile(
        "Industrial",
        "Honest structure — exposed concrete, steel and timber with a crafted edge.",
        ["graphite", "rust", "concrete grey"],
        ["exposed concrete", "blackened steel", "reclaimed timber"],
        ["concrete", "steel", "exposed", "basalt", "graphite", "reclaimed", "structure"],
        ["Contemporary", "Wabi-sabi"],
    ),
    "Wabi-sabi": StyleProfile(
        "Wabi-sabi",
        "Imperfect, tactile and soulful — hand-finished surfaces that age beautifully.",
        ["clay", "ochre", "bone", "smoke"],
        ["limewash", "raw stone", "handmade ceramics", "aged timber"],
        ["lime", "terracotta", "handmade", "ceramic", "raw", "textured", "imperfect", "teak", "hand-troweled"],
        ["Japandi", "Warm Minimalist"],
    ),
}

UNSURE_STYLE = "Not sure yet — guide me"


def has_word(text: str, keyword: str) -> bool:
    """Whole-word / whole-phrase match (so 'low' does not match 'below')."""
    import re

    return re.search(rf"(?<![a-z]){re.escape(keyword)}(?![a-z])", text) is not None
