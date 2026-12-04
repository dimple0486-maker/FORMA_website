"""Interior style recommendation engine."""

from ..schemas.models import StyleSuggestion
from .knowledge import BUDGET_ORDER, STYLES, UNSURE_STYLE, has_word


def _suggestion(name: str, reason: str) -> StyleSuggestion:
    p = STYLES[name]
    return StyleSuggestion(style=p.name, description=p.description, palette=p.palette, materials=p.materials, reason=reason)


def _keyword_votes(text: str) -> dict[str, int]:
    text = text.lower()
    votes: dict[str, int] = {}
    for name, p in STYLES.items():
        hits = sum(1 for k in p.keywords if has_word(text, k))
        if hits:
            votes[name] = hits
    return votes


def recommend_styles(preferred: str | None, property_type: str | None, budget: str | None, description: str | None = None, limit: int = 3) -> list[StyleSuggestion]:
    """Return up to `limit` style directions with a reason for each.

    * A definite preference is honoured first, followed by its closest relatives.
    * "Not sure yet" (or no preference) is resolved from the property type, the
      budget and any style words in the client's own description.
    """
    out: list[StyleSuggestion] = []
    seen: set[str] = set()

    def add(name: str, reason: str) -> None:
        if name in STYLES and name not in seen and len(out) < limit:
            seen.add(name)
            out.append(_suggestion(name, reason))

    votes = _keyword_votes(description or "")

    if preferred and preferred in STYLES:
        add(preferred, "Your stated preference.")
        for rel in STYLES[preferred].related:
            add(rel, f"A close relative of {preferred} that shares its materials and mood.")
        return out

    # Unsure: first, anything the client described in their own words.
    for name, _ in sorted(votes.items(), key=lambda kv: -kv[1]):
        add(name, "Suggested by the words in your project description.")

    budget_rank = BUDGET_ORDER.index(budget) if budget in BUDGET_ORDER else 2
    pt = property_type or ""
    if pt in ("Villa", "Penthouse"):
        add("Contemporary", "Suits large glazed spaces and open plans typical of villas and penthouses.")
        add("Warm Minimalist", "Keeps generous rooms calm and liveable.")
        if budget_rank >= 4:
            add("Modern Classic", "A refined option where the budget allows bespoke joinery and stone.")
    elif pt.startswith("Office") or pt.startswith("Retail"):
        add("Contemporary", "Professional, durable and easy to brand.")
        add("Industrial", "Expresses structure honestly and wears well in busy spaces.")
        add("Warm Minimalist", "Creates a calm, focused atmosphere.")
    elif pt.startswith("Hospitality"):
        add("Wabi-sabi", "Tactile, characterful rooms that photograph beautifully.")
        add("Modern Classic", "Timeless elegance that suits dining and lounges.")
        add("Contemporary", "A clean backdrop for brand and food.")
    else:
        add("Warm Minimalist", "Our most requested direction for city homes: calm, warm and practical.")
        add("Japandi", "Light, low and crafted — ideal for apartments.")
        add("Contemporary" if budget_rank >= 3 else "Wabi-sabi", "Adds character within your budget.")
    if preferred == UNSURE_STYLE and out:
        out[0] = out[0].model_copy(update={"reason": out[0].reason + " We’ll refine this together at the consultation."})
    return out[:limit]
