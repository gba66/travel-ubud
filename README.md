# astro-travel-skeleton

Blank, reusable Astro + Cloudflare travel-site skeleton. **One repo per destination.**
Presentation layer (themes/components) is fully separated from the data layer
(`src/data`); this repo ships as an empty shell with zero real-city content and
is used as a GitHub Template Repository.

## Stack

- Astro 7 (static output, `trailingSlash: always`), Node >= 22.12
- Cloudflare Pages (Git integration; build `npm run verify`, output `dist`). `wrangler.jsonc` stays for local `wrangler dev` only
- Security headers + CSP (Turnstile-ready) in `public/_headers`
- Sitemap via `@astrojs/sitemap`

## Verify

```bash
npm install
npm run verify   # astro build + scripts/check.mjs (34 gates)
```

The gate fails the build on: unexamined facts, internal links to non-existent
routes, affiliate markup without a configured provider (F5), broken HTML↔JSON-LD
double-write, missing llms.txt/robots.txt lines, fake 404, forbidden strings
(purity), stale verification dates, unlabelled paid placements, locale/route
inconsistencies, and empty-directory markup leaks.

## Batch-seed city repos

For deriving many cities at once use the seeder instead of the manual 5 steps:

```bash
npm run seed -- --manifest cities-manifest.json --target <parent-dir> [--only slug1,slug2] [--dry-run]
```

Manifest rows: `{ slug, archetype, brand_name, tagline, primary_lang, seed_notes? }`
(see `cities-manifest.example.json`). Per city it copies the skeleton (no
git/node_modules/dist), rewrites ONLY the identity values in
`src/config/site.config.ts`, writes `SEED-NOTES.md` (reference paths only —
nothing is auto-loaded into data files), and `git init`s `travel-<slug>` on
`main`. The result passes `npm run verify` out of the box because data files
stay empty templates — zero unverified prices or schedules are ever seeded.
Naming contract: one repo `travel-<slug>` ↔ one Cloudflare Pages project
(build `npm run verify`, output `dist`); keep `launch.indexing: 'noindex'`
until launch review.

## Derive a city site (5 steps)

1. **Use the GitHub template** → new private repo `sites/<city-slug>` (or copy the folder and `git init`).
2. **Identity**: fill `src/config/site.config.ts` — name, domain, `archetype`
   (`island` / `landmark` / `town-region`), locales (see multi-language policy in
   `src/data/README.md`), affiliate platforms, Turnstile/subscribe switches, Brand Identity Record.
3. **Look**: pick ONE theme pack in `src/config/theme.config.ts`
   (`editorial-mag` / `practical-guide` / `portal-index`). Restyle only via L1
   tokens in `src/themes/<pack>.css` — never edit `src/styles/tokens.css`.
4. **Data**: fill ONLY `src/data/*.json` + `src/content/guides/*.md`.
   Start from the destination's DRAFT package; facts enter with
   `verified/probable/conflicting` status + source + check date. `unexamined` = not published.
5. **Deploy**: set the `SITE_URL` build environment variable to the production
   origin, then connect the repo to **Cloudflare Pages** via Git integration
   (build command `npm run verify`, output `dist`). `npm run verify` must pass — it is the deploy gate.

## Layout contract

```
src/
  config/       site.config.ts (identity) · theme.config.ts (look)
  themes/       3 L1 token packs (editorial-mag / practical-guide / portal-index)
  styles/       tokens.css — L2 semantic layer, the ONLY tokens components may use
  data/         ALL destination content (see data/README.md for schemas)
  content/      guides/*.md (answer-first frontmatter contract)
  components/   markup contracts shared by every theme pack
  layouts/      BaseLayout.astro (head SEO block, JSON-LD graph, hreflang)
  lib/          jsonld.ts (escape-hardened builders) · seo.ts · facts.ts · sections.ts
  pages/        index · 4 decision sections · destinations/[slug] · guides · partner-with-us · 404
                llms.txt.ts · robots.txt.ts (config-driven crawler classes)
scripts/        check.mjs (build gate) · purity.local.json (gitignored, optional local forbidden list)
public/         _headers (CSP/cache) · favicon.svg
wrangler.jsonc  local `wrangler dev` only — deploy is Cloudflare Pages (Git)
```

## Non-negotiables

- No real-city copy, no placeholder merchants, no fake internal links in this repo.
- Affiliate/business slots render ONLY with a configured provider — empty data renders nothing.
- Paid placements (`featured`/`sponsored`) always carry explicit disclosure.
- Timeliness is displayed: utility tables show `as_of_date`; stale data (>365d) warns on-page.
- Training crawlers (GPTBot/ClaudeBot/CCBot/Applebot-Extended) are site-policy gated;
  search-citability crawlers (OAI-SearchBot/PerplexityBot/Claude-SearchBot) are always allowed.
