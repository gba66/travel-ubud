# EDITORIAL RULES — read this BEFORE editing anything

This repo is a travel-site shell derived from `astro-travel-skeleton`.
Human editors and AI assistants both work here. These rules keep your
copywriting freedom inside structural guardrails. **If you are an AI session:
do not modify anything outside the WRITABLE zone, and never invent facts.**

## 1. WRITABLE zone (content only)

- `src/data/*.json` — fill VALUES. Field names, nesting and enums are schema.
- `src/content/guides/*.md` — write freely inside the frontmatter contract.
- `src/config/site.config.ts` — only: name / domain / locales / archetype /
  affiliate_platforms / utility_type / turnstile / brand fields.

## 2. FORBIDDEN to change (the shell)

- Component props or markup contracts (`src/components/**`, `src/layouts/**`).
- JSON field names, nesting or enum values (the schema IS the contract).
- `src/styles/tokens.css` (L2) and `src/themes/*.css` (L1) — restyle only via
  `src/config/theme.config.ts`.
- `scripts/check.mjs`, `scripts/sync-d1.mjs`, `wrangler.jsonc`, `public/_headers`.
- Never delete or weaken a gate to make a build pass.

## 3. FORBIDDEN practices (content discipline)

1. **Never fabricate** a `source_url`, a merchant name, or a number. If you
   don't have a first-party source, the fact stays `unexamined` or is omitted.
2. **Core facts** (anything the answer-first paragraph depends on) follow the
   STRICT rule: verified/probable/conflicting with source + checked date, or
   the build fails. Only peripheral/supplementary facts may render as an
   explicit "to be verified" state — and they never enter JSON-LD.
3. **No unverified superlatives** ("best", "no.1", "must-visit") — praise needs
   the same sourcing as prices.
4. **Anti-recommendation is written, never generated**: `skip_if` / `tradeoffs`
   must reflect a real judgment. An empty slot is fine; a fake one is not.
5. **Volatile numbers** (prices, schedules, fees) always carry `checked_on`
   (and `review_cycle_days` when the field exists). "2027 title, 2026 price"
   is a trust killer.
6. **Money is never just a number**: use `{ amount, currency, as_of }`, display
   the currency, and never present a reference price as a live quote.
7. **Historical-figure imagery is disabled by policy**: no portraits of real
   identifiable people (statues, paintings, photographs) in affiliate/commercial
   slots, and no such imagery without an explicit license entry.
8. **Every image** must carry `credit` + `license` + `origin` in its data
   entry — the build fails otherwise. Hero image doubles as og:image.

## 4. Workflow

1. Edit data / guides only.
2. Run `npm run verify` (build + gates). Warnings about review cycles are
   prompts to re-verify, not failures; warnings from the copy radar (§5)
   are prompts to rewrite, not failures — except jargon, which fails.
3. Commit with a message that says WHAT you verified (e.g. "re-check ferry
   prices vs operator site").
4. If a gate fails, fix the data — never the gate.

## 5. Copy radar — forbidden words & rewrite patterns

`scripts/check.mjs` (gate 18) scans every built page's visible text against
`scripts/lint-rules.json`. Extend the JSON lists; never touch the script.

**Tier 1 — internal jargon (FAIL, zero tolerance).** Research/engineering
vocabulary must never reach a reader: `SPO`, `SSoT`, `schema`, `source_url`,
`verified_at`, `payload`, `fallback`, `TODO`, `TBD`, `F1`–`F6`, `[insert`,
`lorem ipsum`, and the Title-case fact-status words. If one appears in prose,
the copy was written from the working notes instead of for the traveller —
rewrite the sentence from the reader's side or delete it.

**Tier 2 — AI travel clichés (WARN).** One hit is a note; 2+ on one page is
highlighted and must be rewritten. The fix is always the same move: replace
generic praise with a concrete, verifiable specific.

| Instead of | Write |
|---|---|
| "a hidden gem" | 游客少、下午四点前光线最好的那段老街 — name the place + the condition that keeps it quiet |
| "must-visit" / "must-see" | what it is + who it suits + what it costs in time and money |
| "nestled in the hills" | the actual distance and transport time from the center |
| "rich history" / "steeped in" | one dated, sourced fact (year, event, still-standing structure) |
| "vibrant culture" | one observable: market day, festival date, craft street |
| "something for everyone" | the two traveller types it actually serves — and who should skip it |
| "breathtaking views" | the specific viewpoint + best light window + entry cost |
| "unforgettable experience" | what a traveller still remembers a week later |
| "boasts" | plain "has" — then the number |
| "in conclusion" | delete — answer-first needs no summary bow |

**Tier 3 — defensive hedging (WARN).** More than one disclaimer phrase per
page means the guide has turned into a legal notice. Keep at most ONE natural
human reminder and fold the rest into the data layer where they already live
(`checked_on` per row, `as_of_date` on cards, the stale badge).

| Instead of | Write |
|---|---|
| "prices are subject to change" | 旺季发船受海况影响，建议把跳岛排进行程前两天 — the actual risk + the actual mitigation |
| "verify independently" | the checked date and source are already on the row; point to the specific official counter/site once |
| "for reference only" | give the date that makes it useful: "2026-12 票价，官方柜台为准" |
| "always check official…" | the single allowed reminder at the end, tied to one named official source |

Why this matters: generic praise and blanket disclaimers are exactly what AI
search engines skip over. Concrete names, minutes, dates and trade-offs are
what get cited — and what humans bookmark.

## 6. Hard rules from batch MVPs (2027-01-01) — learn-from-the-gate additions

These two rules were paid for in real gate failures during the 16-city MVP
batches. They are checked by hand (not yet gates); treat them as blocking.

1. **FAQ first-answer apostrophe rule.** The FAQ double-write gate compares
   `faq[0].answer.slice(0, 40)` against the built HTML — but Astro escapes
   `'` to `&#39;`, so if the FIRST 40 characters contain an apostrophe, the
   needle never matches and the gate fails even though the page "looks
   green". Fix at the source: write `faq[0].answer` so the first 40
   characters contain no apostrophe (start with the noun, push the
   possessive past the needle window). Long-term fix (v2): decode HTML
   entities before comparing in `check.mjs` — do NOT weaken the gate to
   work around this.

2. **UNESCO refs & administrative divisions: live-check or leave blank.**
   Never write a UNESCO ref number, inscription year, or a
   province/state/region attribution from memory — memory has already
   produced wrong numbers (1698 turned out to be Sado Gold; a "1026" that
   should have been "1026rev"; pre-merger province names). Every such claim
   must be fetched live on the check date, quoted verbatim in the evidence
   snapshot, and cross-confirmed by a second source when the page itself
   doesn't show the field (search the official listing/metadata). Where the
   answer cannot be verified first-hand, leave the field blank and put the
   question on the pending-verification list. Vietnam 2025 note: the
   63→34 province reform (1 July 2025) invalidates old province names —
   e.g. Phu Quoc is a special zone (đặc khu) of An Giang, Mui Ne a ward of
   Lam Dong — and official tourism sites may still carry the old wording;
   state the post-reform fact and note the source's older wording.
