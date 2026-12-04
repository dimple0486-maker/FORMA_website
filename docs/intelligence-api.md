# FORMA Intelligence Service (Python / FastAPI)

Internal service at `http://127.0.0.1:8000`, called **only by the Node API**
(`backend-node/src/services/intelligence.ts`). Browsers never reach it.

* **Auth:** every `/v1/*` route requires `X-Service-Key: <SERVICE_KEY>` (constant-time compare).
  `SERVICE_KEY` (backend-python/.env) must equal `INTELLIGENCE_SERVICE_KEY` (backend-node/.env).
* **Database:** connects as `forma_readonly` with `default_transaction_read_only = on` and an
  8 s statement timeout. It cannot modify data; Node stores the results it returns.
* **Docs:** interactive OpenAPI at `/docs` when `ENVIRONMENT` ≠ `production`.
* **Errors:** `401` bad key · `422` validation (FastAPI detail format) · `503` database unavailable.

| Method & path | Purpose |
|---|---|
| `GET /health` | Liveness + DB check (no auth, no data) |
| `POST /v1/enquiries/score` | Categorise, assess budget, score & prioritise a lead |
| `GET /v1/recommendations/styles?style&property_type&budget&description` | Style directions |
| `GET /v1/recommendations/projects?style&property_type&budget&size_sqft&limit` | Styles + matching published projects |
| `GET /v1/analytics/{summary\|funnel\|budgets\|trends\|leads\|traffic}?days=7..730` | Reports |

## `POST /v1/enquiries/score`

Request (snake_case, as stored by Node):

```json
{
  "id": 42, "property_type": "Apartment", "property_size_sqft": 1850, "preferred_style": "Japandi",
  "budget_range": "20_40l", "timeline": "1_3_months", "description": "…",
  "consultation_requested": true, "project_location": "Whitefield, Bengaluru", "service_slug": null
}
```

Response:

```json
{
  "category": "Residential — Full Home",
  "budget_tier": "premium",
  "lead_score": 65,
  "priority": "medium",
  "insights": {
    "summary": "Residential — Full Home: apartment of 1,850 sq ft in Whitefield, Bengaluru, ₹20–40 Lakhs, …",
    "reasons": ["Budget ₹20–40 Lakhs (+21).", "Budget fit is tight for the scope (+9).", "…"],
    "score_breakdown": { "budget_level": 21, "budget_fit": 9, "timeline": 15, "engagement": 4, "property": 8, "style_clarity": 8 },
    "budget": { "scope": "full_property", "rate_per_sqft_inr": 1622, "adequacy_ratio": 0.74, "fit": "tight", "note": "…" },
    "recommended_styles": ["Japandi", "Warm Minimalist", "Wabi-sabi"],
    "style_details": [{ "style": "Japandi", "description": "…", "palette": ["…"], "materials": ["…"], "reason": "…" }],
    "suggested_services": ["kitchen-design", "space-planning", "turnkey-interior-solutions"],
    "next_action": "Reply within one working day with two or three relevant portfolio projects and a call slot."
  }
}
```

### Scoring model (transparent, rules-based)

| Component | Max | Rule |
|---|---|---|
| Budget level | 30 | below ₹5L 4 · ₹5–10L 9 · ₹10–20L 15 · ₹20–40L 21 · ₹40–75L 26 · ₹75L+ 30 |
| Budget fit | 20 | budget midpoint ÷ estimated requirement: ≥1.5 comfortable 20 · ≥0.9 well matched 17 · ≥0.55 tight 9 · else under-scoped 2 |
| Timeline | 15 | 1–3 months 15 · immediately 14 · 3–6 months 10 · 6+ months 5 · exploring 2 |
| Engagement | 15 | consultation requested +8 · brief ≥120 chars +7 (≥30 chars +4) · links in brief −10 |
| Property | 12 | villa / penthouse / hospitality 12 · independent house 10 · office 9 · apartment / retail 8 · other 4 |
| Style clarity | 8 | definite style 8 · “not sure” 5 |

**Priority:** ≥ 70 high · ≥ 45 medium · otherwise low.
**Requirement:** full property = sq ft × minimum design-led rate for the property type
(₹1,800–3,000 / sq ft); single-room and advisory services use typical scope costs.
All benchmarks live in `backend-python/app/services/knowledge.py` for the studio to tune.

**Categories:** Hospitality · Commercial · Room Design · Design Advisory · Villa ·
Luxury Residential · Residential — Full Home.
**Budget tiers:** entry · mid · premium · luxury · ultra_luxury.

## Recommendations

`/v1/recommendations/projects` ranks published projects by: category affinity with the
property type (0–3), whole-word overlap between the style's vocabulary and the project's
materials and text (0–3), similarity of scale (0–1.5) and a featured boost (0.5). Each
result carries a human-readable `reason`. Node exposes it publicly as
`GET /api/recommendations` (empty result if this service is down) and the website shows it
on the enquiry confirmation screen.

## Analytics

All reports accept `days` (7–730) and return `window_days`.

| Report | Contents |
|---|---|
| `summary` | enquiries (and change vs previous window), completed, win rate, high priority, consultations, average lead score, unscored, open pipeline value (sum of budget midpoints), page views, sessions, project views, visit→enquiry rate |
| `funnel` | visits → viewed a project → started enquiry → submitted → contacted → consultation → in progress → completed (stage “reached” = current or historical status), with step-to-step conversion |
| `budgets` | per budget band: enquiries, share, completed, win rate, average score, open pipeline value; plus a plain-language insight |
| `trends` | weekly enquiries, high-priority enquiries, page views and sessions |
| `leads` | breakdowns by priority, category, property type, style, timeline, city; score distribution |
| `traffic` | top pages, most-viewed projects, devices, referrers, key interactions |
