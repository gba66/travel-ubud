# Data layer — the ONLY place a derived site fills content

Presentation code never contains destination content. Every derived site edits
ONLY this folder (+ `src/config/site.config.ts`, `src/config/theme.config.ts`,
`src/content/guides/*.md`, and `EDITORIAL_RULES.md` for the writing rules).
All files are blank templates: empty arrays and empty strings render graceful
empty states — nothing breaks, no fake content.

## IMAGE CONTRACT (applies everywhere an image appears)

Every image in the data layer is an object, never a bare string:

```json
{
  "src": "/images/foo.jpg",
  "width": 1600,
  "height": 1067,
  "focal_point": "50% 35%",
  "alt": "Description of the image",
  "credit": "Photographer / Library",
  "license": "CC BY 4.0 or proprietary",
  "origin": "own | licensed | archive | map-tile"
}
```

- `focal_point` is an `object-position` string — keeps faces/subjects in frame
  across every aspect-ratio crop (hero 3:2 or 16:9, cards 4:3, galleries 1:1).
- `width`/`height` are mandatory: no layout shift (CLS), ever.
- **credit + license + origin are FAIL-level**: an image missing them breaks the build.
- The destination `hero_image` doubles as the og:image (same-source rule).
- Historical-figure imagery policy: see EDITORIAL_RULES.md §3.7.

## Fact verification states (process-doc 00)

| status        | meaning                        | rendering                                   |
| ------------- | ------------------------------ | ------------------------------------------- |
| `verified`    | confirmed against an authority | green badge, published                      |
| `probable`    | good evidence, not confirmed   | amber badge, published                      |
| `conflicting` | sources disagree               | red badge, published with explicit note     |
| `unexamined`  | never checked                  | **REJECTED at build (check.mjs fails)**     |

Two-tier escape hatch (Owner-approved): facts on the answer-first evidence
chain are STRICT (unexamined fails the build); peripheral/supplementary facts
may render an explicit "to be verified" state and never enter JSON-LD.

## destination.json — site destination overview

| field          | type            | notes                                                     |
| -------------- | --------------- | --------------------------------------------------------- |
| `name`/`slug`/`country`/`summary`/`answer_first` | string | identity + answer-first block |
| `hero_image`   | object \| null  | IMAGE CONTRACT; also og:image; null => text hero          |
| `coordinates`  | `{lat,lng}` \| null | light spatial anchor (no map SDK — slots only)        |
| `at_a_glance`  | array           | `[{label, value, as_of?}]` — 3–4 hard capsules for the mobile strip; empty hides the slot |
| `vibe`         | object \| null  | `{crowd_level: low\|moderate\|high, heat_or_rain_risk: low\|moderate\|high, pace: slow\|balanced\|packed}` |
| `skip_if`      | string          | editorial honesty: who this destination is NOT for        |
| `regions`      | array           | `{slug, name, summary}` → `/destinations/{slug}/`         |
| `utility`      | object \| null  | `{type, title, as_of_date, season_window?, methodology_note?, rows:[{label, value, source_url?, checked_on?}]}`; `as_of_date` REQUIRED; >365d renders an on-page stale warning |

## facts.json — SPO structured fact table (pure array)

`[{ id, label, value, status, source_url, checked_on, note?, category?, review_cycle_days?, cost?, mention? }]`

- `category`: `price | fee | schedule | hours | general` — the first four are
  VOLATILE classes: they SHOULD carry `review_cycle_days` (365 tickets / 90
  ferries / 180 visas / 30 construction; missing => build WARNING).
- `cost`: `{amount, currency, as_of, note?}` — structured form for money;
  display always shows currency + as-of, never a fake live quote.
- `mention`: guide slugs whose body must quote this fact's number — checked
  as a WARNING (body/fact drift detector).
- Rendered by `FactTable`, mirrored into JSON-LD (double-write discipline).

## volatile_facts.json — RESERVED for the unified D1 registry (city 3–5)

Kept strictly separate from `facts.json`: facts.json holds hand-written
editorial facts; volatile_facts.json is fully owned by `scripts/sync-d1.mjs`
(`npm run sync:d1`; wholesale overwrite is safe — single source). Without D1
credentials in the environment the script skips with a visible warning and
exits 0 (red line 3 — CI and Cloudflare Pages builds run credential-less by design).

Row shape mirrors the D1 `volatile_facts` table: `{ id, category:
price|fee|schedule|hours, value_display, numeric_val?, currency?, source_url,
verified_at, review_cycle_days, next_review_at }`. Timeliness is DERIVED,
never hand-flagged: `next_review_at` MUST equal
`verified_at + review_cycle_days`, and an overdue date raises a build
WARNING. check.mjs gate 20 validates all of this and skips while the file
is empty; gate 19 anchors every volatile row's value to a rendered page.

## entities.json — POIs / operators / hotels (pure array)

`[{ id, name, category, summary, url, status, source_url, checked_on, region?, featured?, skip_if?, tradeoffs?, images?, affiliate? }]`

- `category`: `attraction | food | stay | transport | tour | service`.
- `skip_if` / `tradeoffs`: EDITORIAL JUDGMENTS — deliberately outside the
  fact-status system; written by humans, never auto-generated.
- `images[]`: IMAGE CONTRACT entries.
- `affiliate`: `{ platform, offer_id, why_this_pick }` — the affiliate button
  renders ONLY if the provider is configured (F5) AND `why_this_pick` is
  non-empty (no reason, no recommendation).

## faq.json — FAQ blocks + FAQPage JSON-LD (pure array)

`[{ question, answer, status }]` — answers visible in HTML and mirrored into
JSON-LD (double-write, checked by check.mjs).

## affiliates.json — provider registry

`providers: [{ platform, label, url_template, intent_group?, placement? }]`.
F5 rule: no provider, no card. Never invent merchant names.

## stay_zones.json / stay_offers.json — two-layer stay decision

- Zones (layer 1): `{id, name, summary, distance_to_center?, transport?,
  best_for?, tradeoffs?, status, source_url?, checked_on?}` — empty hides all.
- Offers (layer 2): `{id, zone_id, name, summary, url?, status, source_url?,
  checked_on, review_cycle_days?, images?, affiliate?}` — `checked_on`
  REQUIRED; `affiliate.why_this_pick` REQUIRED for the button to render.

## businesses.json — optional B2B directory

`[{ id, name, category, summary, url?, tier, disclosure?, status, source_url?, checked_on? }]`
— `tier`: organic (editorial) / featured / sponsored (paid, ALWAYS disclosed).
Commercial density: at most `site.config.commerce.max_commercial_per_page`
(default 3) affiliate slots + business cards per page — FAIL gate.

## internal_links.json — internal link registry

`links: [{ anchor, target, source? }]` — `target` validated against built
routes at build time (FAIL). Empty renders nothing.

## destination.json `quick_facts` — entity disambiguation (GEO)

`[{ key, label, value, lat?, lng? }]` — `key` ∈ area|coordinates|region|
gateway|timezone|currency|language|best_window. Empty `value` entries render
nothing. Double-written: visible second-screen `<dl>` (EntityQuickFacts) AND
the home TouristDestination JSON-LD (`additionalProperty` uses the machine
`key` as name; coordinates entries with numeric `lat`/`lng` become `geo`;
the `region` entry joins `containedInPlace`) — FAIL gate.

## Guides (`src/content/guides/*.md`)

Frontmatter: `title`, `description`, `answer_first`, `pillar?`, `entity?`,
`pubDate`, `updated?`, `draft?` plus editorial accountability:
`author?` (writer/compiler), `verified_by?` (first-party checker),
`changelog?` (`[{date, note}]`, max 3 — e.g. "checked 2026–2027 high-season
ferry schedule"), `logistics?` (`[{route, transfer_time?, last_service_risk?,
weather_fallback?}]`), `skip_if?` (who this guide is NOT for).

## /data/verified-facts.json — machine-readable feed (GEO)

Build-time endpoint (`src/pages/data/verified-facts.json.ts`) generated from
the SAME source and filter as the pages: `publishableFacts` over facts.json +
volatile_facts.json (one data path — feed and pages cannot drift). Internal
fields (mention) are stripped; volatile rows adopt the feed schema
(`value_display` -> `value`, `verified_at` -> `checked_on`). check.mjs gate
19: feed counts must match source, and every feed value must appear on a
rendered page (data with no rendered anchor FAILs — wire the page first).
Linked from llms.txt; cached 1h via `_headers`.

## Multi-language policy (site.config `locales`)

`[{ code, status: active|planned|noindex, shared_facts_ref? }]` — active needs
a built route; planned/noindex must NOT have one; hreflang sets must close
across all active locales (all FAIL-level in check.mjs).
