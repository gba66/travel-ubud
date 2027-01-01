#!/usr/bin/env node
/**
 * Build gate for the skeleton. Runs AFTER `astro build` (npm run verify).
 * Fails loudly on:
 *  1. data schema violations (incl. `unexamined` facts — never publish)
 *  2. internal links pointing at non-existent routes
 *  3. F5: affiliate output without a configured provider
 *  4. broken double-write (FAQ answer visible in HTML but missing in JSON-LD)
 *  5. llms.txt / robots.txt missing required lines
 *  6. missing or fake 404 page
 *  7. purity: forbidden strings anywhere in the repo (git-tracked text
 *     files + src/public on disk; check.mjs itself is the only exemption)
 *  8. timeliness: utility/stay offers missing or stale verification dates
 *  9. commerce disclosure: paid tiers must carry explicit disclosure
 * 10. media contract: images must carry credit/license/origin (FAIL)
 * 11. commerce density: per-page commercial cap from site.config (FAIL)
 * 12. review cycle: volatile facts without cadence (WARN, non-blocking)
 * 13. i18n closure: active locales need routes, planned locales need absence
 * 14. on-demand rendering: empty directories/blocks leave no markup
 * 15. self-link hygiene: strip/chain blocks never link to the current page
 * 16. semantic landmarks: header/main/footer/nav on every page, figures captioned
 * 17. GEO entity: quick_facts double-write + footer trust anchors resolve
 * 18. copy radar: internal jargon never public (FAIL — case-insensitive,
 *     attribute-aware, legal fact badges exempt); AI cliches and defensive
 *     hedging tracked as warnings (rules in scripts/lint-rules.json)
 * 19. verified-facts feed: counts match source, values anchored to rendered
 *     pages; llms.txt links must all resolve
 * 20. volatile schema: D1 rows need category/source_url/verified_at and a
 *     next_review_at derived from verified_at + review_cycle_days; skipped
 *     while the reserved layer is empty
 *
 * Purity list is extensible per machine via scripts/purity.local.json
 * (gitignored): { "forbidden": ["city-slug", ...] } — matched only inside
 * src/data/** and src/content/**.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
const errors = [];
const warnings = [];
const checks = [];

function check(name, fn) {
  try {
    const detail = fn();
    checks.push(`ok   ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (e) {
    errors.push(`FAIL ${name} — ${e.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// ---------- helpers ----------

function walk(dir, cb) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, cb);
    else cb(full);
  }
}

function readJson(p) {
  return JSON.parse(readFileSync(p, 'utf8'));
}

function routes() {
  const set = new Set();
  walk(DIST, (file) => {
    if (!file.endsWith('index.html')) return;
    const rel = relative(DIST, file).split(sep);
    rel.pop(); // index.html
    const path = rel.length === 0 ? '/' : `/${rel.join('/')}/`;
    set.add(path);
  });
  return set;
}

function allFiles(baseDirs, exts) {
  const out = [];
  for (const base of baseDirs) {
    walk(join(ROOT, base), (file) => {
      if (exts.some((e) => file.endsWith(e))) out.push(file);
    });
  }
  return out;
}

const DAY_MS = 86_400_000;
const MAX_AGE_DAYS = 365;

function parseIsoDate(value, label) {
  assert(typeof value === 'string' && value.trim(), `${label} missing`);
  const d = new Date(value);
  assert(!Number.isNaN(d.valueOf()), `${label} "${value}" is not a valid date`);
  return d;
}

function assertFresh(value, label) {
  const d = parseIsoDate(value, label);
  const age = (Date.now() - d.valueOf()) / DAY_MS;
  assert(age <= MAX_AGE_DAYS, `${label} is stale (${Math.round(age)} days old > ${MAX_AGE_DAYS})`);
  assert(age >= -1, `${label} is in the future: ${value}`);
}

/** Extract locale entries from site.config.ts source (build-free structural check). */
function readSiteConfigText() {
  return readFileSync(join(ROOT, 'src/config/site.config.ts'), 'utf8');
}

function siteLocales() {
  const text = readSiteConfigText();
  const re = /\{\s*code:\s*'([^']+)'\s*,\s*status:\s*'(active|planned|noindex)'/g;
  const out = [];
  let m;
  while ((m = re.exec(text)) !== null) out.push({ code: m[1], status: m[2] });
  return out;
}

function siteDefaultLocale() {
  const m = readSiteConfigText().match(/defaultLocale:\s*'([^']+)'/);
  assert(m, 'site.config.ts: defaultLocale missing');
  return m[1];
}

function siteMaxCommercialPerPage() {
  const m = readSiteConfigText().match(/max_commercial_per_page:\s*(\d+)/);
  assert(m, 'site.config.ts: commerce.max_commercial_per_page missing');
  return Number(m[1]);
}

/** Launch posture from site.config.ts — 'noindex' (default) or 'public'. */
function siteIndexing() {
  // Only matches a concrete value line `launch: { indexing: 'noindex' }` —
  // NOT the interface's `'noindex' | 'public'` type union.
  const m = readSiteConfigText().match(/launch:\s*\{\s*indexing:\s*'(noindex|public)',?\s*\}/);
  assert(m, "site.config.ts: launch.indexing missing (use 'noindex' | 'public')");
  return m[1];
}

/** Recursively collect every object that looks like an image contract ({src,...}). */
function collectImages(value, path, out) {
  if (Array.isArray(value)) {
    value.forEach((v, i) => collectImages(v, `${path}[${i}]`, out));
    return;
  }
  if (value && typeof value === 'object') {
    if (typeof value.src === 'string' && value.src) out.push({ path, image: value });
    for (const [k, v] of Object.entries(value)) {
      if (k !== 'src') collectImages(v, `${path}.${k}`, out);
    }
  }
}

function dataImages() {
  const files = ['destination.json', 'entities.json', 'stay_zones.json', 'stay_offers.json'];
  const out = [];
  for (const f of files) {
    collectImages(readJson(join(ROOT, 'src/data', f)), f, out);
  }
  return out;
}

const NUM = (s) => String(s).replace(/[,\s\u00a0]/g, '').match(/\d+/)?.[0];

// ---------- 1. data schema ----------

check('schema: destination.json', () => {
  const d = readJson(join(ROOT, 'src/data/destination.json'));
  for (const key of ['name', 'slug', 'country', 'summary', 'answer_first']) {
    assert(typeof d[key] === 'string', `missing string field: ${key}`);
  }
  assert(Array.isArray(d.regions), 'regions must be an array');
  for (const r of d.regions) {
    assert(r.slug && r.name, 'region entries need slug + name');
  }
  if (d.utility !== null) {
    assert(
      typeof d.utility.type === 'string' &&
        typeof d.utility.title === 'string' &&
        Array.isArray(d.utility.rows),
      'utility must be null or {type, title, as_of_date, rows}',
    );
  }
  const QF_KEYS = ['area', 'coordinates', 'region', 'gateway', 'timezone', 'currency', 'language', 'best_window'];
  assert(Array.isArray(d.quick_facts), 'quick_facts must be an array');
  for (const qf of d.quick_facts) {
    assert(QF_KEYS.includes(qf.key), `quick_facts key "${qf.key}" not in allowed set ${QF_KEYS.join('|')}`);
    assert(qf.label && typeof qf.label === 'string', `quick_facts ${qf.key}: label required`);
    assert(typeof qf.value === 'string', `quick_facts ${qf.key}: value must be a string (empty = not rendered)`);
  }
  return `${d.regions.length} regions, ${d.quick_facts.length} quick facts`;
});

const STATUSES = ['verified', 'probable', 'conflicting', 'unexamined'];

check('schema: facts.json (unexamined never publishes)', () => {
  const facts = readJson(join(ROOT, 'src/data/facts.json'));
  assert(Array.isArray(facts), 'must be an array');
  for (const f of facts) {
    assert(STATUSES.includes(f.status), `bad status on fact ${f.id ?? f.label}`);
    assert(f.status !== 'unexamined', `fact "${f.id ?? f.label}" is unexamined — fill or drop it before publishing`);
  }
  return `${facts.length} facts, all publishable`;
});

check('schema: entities.json', () => {
  const entities = readJson(join(ROOT, 'src/data/entities.json'));
  assert(Array.isArray(entities), 'must be an array');
  for (const e of entities) {
    assert(e.id && e.name && e.category, `entity ${e.id ?? '(no id)'} needs id/name/category`);
    assert(STATUSES.includes(e.status), `bad status on entity ${e.id}`);
  }
  return `${entities.length} entities`;
});

check('schema: faq.json', () => {
  const faq = readJson(join(ROOT, 'src/data/faq.json'));
  assert(Array.isArray(faq), 'must be an array');
  for (const f of faq) {
    assert(f.question && f.answer, 'FAQ entries need question + answer');
  }
  return `${faq.length} FAQs`;
});

check('schema: affiliates.json (F5 registry)', () => {
  const aff = readJson(join(ROOT, 'src/data/affiliates.json'));
  assert(Array.isArray(aff.providers), 'providers must be an array');
  for (const p of aff.providers) {
    assert(p.platform && typeof p.url_template === 'string', `provider ${p.platform ?? '?'} needs platform + url_template`);
    if (p.placement) {
      assert(
        ['things-to-do', 'where-to-stay', 'guide', 'utility'].includes(p.placement),
        `provider ${p.platform}: bad placement "${p.placement}"`,
      );
    }
  }
  return `${aff.providers.length} providers`;
});

check('schema: stay_zones.json (decision layer 1)', () => {
  const data = readJson(join(ROOT, 'src/data/stay_zones.json'));
  assert(Array.isArray(data.zones), 'zones must be an array');
  for (const z of data.zones) {
    assert(z.id && z.name && z.summary, `zone ${z.id ?? '?'} needs id/name/summary`);
    assert(STATUSES.includes(z.status), `bad status on zone ${z.id}`);
    if (z.source_url) assert(z.checked_on, `zone ${z.id}: source_url requires checked_on`);
  }
  return `${data.zones.length} zones`;
});

check('schema: stay_offers.json (decision layer 2)', () => {
  const data = readJson(join(ROOT, 'src/data/stay_offers.json'));
  assert(Array.isArray(data.offers), 'offers must be an array');
  const zones = new Set(readJson(join(ROOT, 'src/data/stay_zones.json')).zones.map((z) => z.id));
  for (const o of data.offers) {
    assert(o.id && o.name, `offer ${o.id ?? '?'} needs id/name`);
    assert(o.zone_id && zones.has(o.zone_id), `offer ${o.id}: zone_id "${o.zone_id}" not found in stay_zones.json`);
    assert(STATUSES.includes(o.status), `bad status on offer ${o.id}`);
    assert(o.checked_on, `offer ${o.id}: checked_on is REQUIRED (volatile pricing)`);
  }
  return `${data.offers.length} offers`;
});

check('schema: businesses.json (B2B tiers)', () => {
  const data = readJson(join(ROOT, 'src/data/businesses.json'));
  assert(Array.isArray(data.businesses), 'businesses must be an array');
  for (const b of data.businesses) {
    assert(b.id && b.name && b.category, `business ${b.id ?? '?'} needs id/name/category`);
    assert(['organic', 'featured', 'sponsored'].includes(b.tier), `business ${b.id}: bad tier "${b.tier}"`);
    if (b.tier !== 'organic' && !(b.disclosure && b.disclosure.trim())) {
      assert(false, `business ${b.id}: paid tier "${b.tier}" requires an explicit disclosure`);
    }
  }
  return `${data.businesses.length} businesses`;
});

check('schema: internal_links.json', () => {
  const links = readJson(join(ROOT, 'src/data/internal_links.json'));
  assert(Array.isArray(links.links), 'links must be an array');
  return `${links.links.length} links`;
});

// ---------- 2. internal link targets ----------

check('internal links: all targets resolve to built routes', () => {
  const links = readJson(join(ROOT, 'src/data/internal_links.json')).links;
  if (links.length === 0) return 'no links (empty skeleton)';
  const set = routes();
  for (const l of links) {
    assert(set.has(l.target), `target not built: ${l.target} (anchor "${l.anchor}")`);
  }
  return `${links.length} links resolved`;
});

// ---------- 3. F5: no affiliate output without provider ----------

check('F5: no affiliate cards without configured providers', () => {
  const providers = readJson(join(ROOT, 'src/data/affiliates.json')).providers;
  const htmlFiles = allFiles(['dist'], ['.html']);
  const bad = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    if (providers.length === 0 && html.includes('affiliate-slot')) {
      bad.push(relative(ROOT, file));
    }
  }
  assert(bad.length === 0, `affiliate markup present but providers empty: ${bad.join(', ')}`);
  return providers.length === 0 ? 'providers empty — no affiliate markup anywhere' : `${providers.length} providers configured`;
});

// ---------- 4. double-write (FAQ: HTML visible === JSON-LD) ----------

check('double-write: FAQ answers appear in both HTML and JSON-LD', () => {
  const faq = readJson(join(ROOT, 'src/data/faq.json'));
  if (faq.length === 0) return 'no FAQs (empty skeleton)';
  const needle = faq[0].answer.slice(0, 40);
  const htmlFiles = allFiles(['dist'], ['.html']);
  let inHtml = null;
  let inLd = null;
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    // Visible = whole document minus ld+json script bodies (a value present
    // ONLY inside a JSON script is not visible to humans).
    const visible = html.replace(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, '');
    if (!visible.includes(needle)) continue;
    inHtml = relative(ROOT, file);
    const ld = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => m[1])
      .join('\n');
    if (ld.includes(needle.slice(0, 20))) inLd = relative(ROOT, file);
  }
  assert(inHtml, 'FAQ answer not visible in any HTML');
  assert(inLd, 'FAQ answer visible but missing from JSON-LD (double-write broken)');
  return `spot-checked in ${inLd}`;
});

// ---------- 5. llms.txt / robots.txt required lines ----------

check('llms.txt v2.1 required lines + listed routes resolve', () => {
  const txt = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert(/^# /m.test(txt), 'missing H1 line');
  assert(/^> /m.test(txt), 'missing blockquote summary');
  assert(/^Base URL: /m.test(txt), 'missing "Base URL:" line');
  assert(/## /.test(txt), 'missing H2 sections');
  assert(/\]\(\/.*\/\)/.test(txt), 'links must be relative');
  // every listed site link must resolve: built route OR existing dist file
  // (guides -> built routes; /data/verified-facts.json -> endpoint file)
  const built = routes();
  const hrefs = [...txt.matchAll(/\]\((\/[^)\s]+)\)/g)].map((m) => m[1]);
  const dead = hrefs.filter((href) => !built.has(href) && !existsSync(join(DIST, href.replace(/^\//, ''))));
  assert(dead.length === 0, `llms.txt lists unresolvable links: ${dead.join(', ')}`);
  return `H1 + blockquote + Base URL + sections + relative links (${hrefs.length} links resolve)`;
});

check('robots.txt crawler classes', () => {
  const txt = readFileSync(join(DIST, 'robots.txt'), 'utf8');
  if (siteIndexing() === 'noindex') {
    assert(/User-agent: \*\s*\n\s*Disallow: \//.test(txt), 'noindex mode: robots.txt must wildcard-Disallow /');
    assert(!/^Sitemap: /m.test(txt), 'noindex mode: Sitemap line must be withheld');
    assert(!txt.includes('OAI-SearchBot'), 'noindex mode: per-crawler allow groups must be absent');
    return 'noindex posture: wildcard disallow, sitemap withheld';
  }
  assert(/User-agent: \*/.test(txt), 'missing wildcard group');
  for (const agent of ['OAI-SearchBot', 'PerplexityBot', 'Claude-SearchBot']) {
    assert(txt.includes(`User-agent: ${agent}`), `missing citability crawler: ${agent}`);
  }
  for (const agent of ['GPTBot', 'ClaudeBot', 'CCBot']) {
    assert(txt.includes(`User-agent: ${agent}`), `missing training crawler: ${agent}`);
  }
  assert(/^Sitemap: /m.test(txt), 'missing Sitemap line');
  return 'citability allowed + training gated + sitemap';
});

check('indexing posture consistency (meta robots × robots.txt × sitemap link)', () => {
  const noindex = siteIndexing() === 'noindex';
  const htmls = [];
  walk(DIST, (f) => {
    if (f.endsWith('.html')) htmls.push(f);
  });
  const offenders = [];
  for (const f of htmls) {
    const html = readFileSync(f, 'utf8');
    const hasNoindex = /name=["']robots["'][^>]*content=["'][^"']*noindex/.test(html);
    if (hasNoindex !== noindex) {
      offenders.push(`${relative(ROOT, f)} ${noindex ? 'MISSING noindex meta' : 'has noindex meta'}`);
    }
    const hasSitemapLink = /rel=["']sitemap["']/.test(html);
    if (hasSitemapLink === noindex) {
      offenders.push(`${relative(ROOT, f)} ${noindex ? 'sitemap link present' : 'sitemap link missing'}`);
    }
  }
  assert(offenders.length === 0, `indexing posture mismatch:\n  ${offenders.slice(0, 10).join('\n  ')}`);
  return `${noindex ? 'noindex' : 'public'} posture consistent across ${htmls.length} pages`;
});

// ---------- 6. real 404 ----------

check('404 page is real', () => {
  const file = join(DIST, '404.html');
  assert(existsSync(file), 'dist/404.html missing');
  const html = readFileSync(file, 'utf8');
  assert(!/http-equiv=["']?refresh/i.test(html), '404 must not be a meta-refresh redirect');
  assert(html.includes('Page not found'), '404 content missing');
  return 'exists, no redirect';
});

// ---------- 7. purity ----------

const PURITY_EXTS = [
  '.astro', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.css', '.scss',
  '.json', '.jsonc', '.md', '.mdx', '.html', '.svg', '.txt', '.yml', '.yaml', '.toml',
];

/**
 * Every text file the repo actually consists of: git-tracked files (docs,
 * config, wrangler.jsonc — an old-site domain in a comment or README leaks
 * the same way one in code does) UNION src/ + public/ on disk (untracked
 * new files). scripts/check.mjs is the only exemption: it IS the
 * interception list, so its own FORBIDDEN strings are gate machinery.
 */
function purityFiles() {
  let tracked = [];
  try {
    tracked = execSync('git ls-files -z', { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
      .split('\0')
      .filter(Boolean)
      .filter((f) => PURITY_EXTS.some((e) => f.endsWith(e)))
      .map((f) => join(ROOT, f));
  } catch {
    throw new Error('git ls-files failed — the purity gate needs a git checkout');
  }
  const set = new Map();
  for (const f of [...tracked, ...allFiles(['src', 'public'], PURITY_EXTS)]) set.set(f, true);
  return [...set.keys()].filter((f) => relative(ROOT, f) !== join('scripts', 'check.mjs'));
}

check('purity: no forbidden strings anywhere in the repo', () => {
  const FORBIDDEN = [
    'giliairguide.com',
    'mexicobacalar.com',
    'visitmagelang.com',
    'MCVIETNAM',
  ];
  const files = purityFiles();
  const hits = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const word of FORBIDDEN) {
      if (text.toLowerCase().includes(word.toLowerCase())) {
        hits.push(`${relative(ROOT, file)} → ${word}`);
      }
    }
  }
  assert(hits.length === 0, `forbidden strings:\n  ${hits.join('\n  ')}`);
  return `${files.length} files scanned (git-tracked + src/public), 0 hits (fixed list)`;
});

check('purity: local forbidden list (purity.local.json, optional)', () => {
  const localPath = join(ROOT, 'scripts/purity.local.json');
  if (!existsSync(localPath)) return 'skipped — no local list';
  const { forbidden } = readJson(localPath);
  assert(Array.isArray(forbidden), 'purity.local.json needs {"forbidden": [...]}');
  const files = allFiles(['src/data', 'src/content', 'public'], ['.json', '.md', '.astro', '.ts']);
  const hits = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8').toLowerCase();
    for (const word of forbidden) {
      if (word && text.includes(String(word).toLowerCase())) {
        hits.push(`${relative(ROOT, file)} → ${word}`);
      }
    }
  }
  assert(hits.length === 0, `local forbidden strings:\n  ${hits.join('\n  ')}`);
  return `${files.length} files scanned against ${forbidden.length} local terms, 0 hits`;
});

// ---------- 8. timeliness ----------

check('timeliness: utility widget verified and fresh', () => {
  const d = readJson(join(ROOT, 'src/data/destination.json'));
  if (!d.utility) return 'no utility (empty skeleton)';
  assertFresh(d.utility.as_of_date, 'utility.as_of_date');
  for (const row of d.utility.rows) {
    if (row.source_url) assert(row.checked_on, `utility row "${row.label}": source_url requires checked_on`);
    if (row.checked_on) assertFresh(row.checked_on, `utility row "${row.label}".checked_on`);
  }
  return `as_of ${d.utility.as_of_date}, ${d.utility.rows.length} rows`;
});

check('timeliness: stay offers fresh', () => {
  const data = readJson(join(ROOT, 'src/data/stay_offers.json'));
  if (data.offers.length === 0) return 'no offers (empty skeleton)';
  for (const o of data.offers) {
    assertFresh(o.checked_on, `offer ${o.id}.checked_on`);
  }
  return `${data.offers.length} offers fresh`;
});

// ---------- 9. commerce disclosure ----------

check('disclosure: paid listings always labelled', () => {
  const businesses = readJson(join(ROOT, 'src/data/businesses.json')).businesses;
  const htmlFiles = allFiles(['dist'], ['.html']);
  const problems = [];
  let paidCards = 0;
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const rel = relative(ROOT, file);
    // Per-card check (audit P2-1): one card's disclosure must never vouch for
    // another's, and a CSS class name alone is NOT disclosure text — the card
    // must carry the visible disclosure words as a text node. A card with no
    // link is legal without rel="sponsored".
    const cards = html.match(/<article[^>]*class="[^"]*business-card[^"]*"[^>]*>[\s\S]*?<\/article>/g) || [];
    for (const card of cards) {
      if (!/business-card--(sponsored|featured)/.test(card)) continue;
      paidCards++;
      const visible = card.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').toLowerCase();
      if (!/sponsored placement|paid featured listing/.test(visible)) {
        problems.push(`${rel}: paid card without visible disclosure text`);
      }
      if (card.includes('<a') && !/rel="sponsored/.test(card)) {
        problems.push(`${rel}: paid card link missing rel="sponsored"`);
      }
    }
    if (businesses.length === 0 && /class="[^"]*business-card/.test(html)) {
      problems.push(`${rel}: business card markup present with empty directory`);
    }
  }
  assert(problems.length === 0, problems.join('; '));
  return businesses.length === 0 ? 'no businesses (empty skeleton)' : `${businesses.length} businesses, ${paidCards} paid cards checked per-card`;
});

// ---------- 10. media contract (FAIL) ----------

check('media: image contract complete (credit/license/origin)', () => {
  const images = dataImages();
  if (images.length === 0) return 'no images (empty skeleton)';
  const problems = [];
  for (const { path, image } of images) {
    for (const key of ['width', 'height', 'alt', 'credit', 'license', 'origin']) {
      if (!image[key]) problems.push(`${path}: image missing "${key}"`);
    }
    if (image.origin && !['own', 'licensed', 'archive', 'map-tile'].includes(image.origin)) {
      problems.push(`${path}: bad origin "${image.origin}"`);
    }
    if (image.focal_point && !/^\d{1,3}%\s+\d{1,3}%$/.test(String(image.focal_point))) {
      problems.push(`${path}: focal_point must be an object-position string like '50% 35%'`);
    }
  }
  assert(problems.length === 0, problems.join('; '));
  return `${images.length} image(s), contracts complete`;
});

// ---------- 11. commerce density (FAIL) ----------

check('commerce: per-page commercial density cap', () => {
  const max = siteMaxCommercialPerPage();
  const htmlFiles = allFiles(['dist'], ['.html']);
  const offenders = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const count =
      (html.match(/class="affiliate-slot/g) || []).length +
      (html.match(/class="card business-card/g) || []).length;
    if (count > max) offenders.push(`${relative(ROOT, file)}: ${count} > ${max}`);
  }
  assert(offenders.length === 0, `density cap exceeded — ${offenders.join('; ')}`);
  return `cap ${max}/page, max seen within cap`;
});

// ---------- 12. review cycle (WARN) ----------

check('review: volatile facts declare a review cycle', () => {
  const facts = readJson(join(ROOT, 'src/data/facts.json'));
  const volatileClasses = ['price', 'fee', 'schedule', 'hours'];
  let volatileCount = 0;
  for (const f of facts) {
    if (f.category && volatileClasses.includes(f.category)) {
      volatileCount++;
      if (!f.review_cycle_days) {
        warnings.push(`fact "${f.id}" is ${f.category}-class but has no review_cycle_days`);
      } else {
        const next = new Date(f.checked_on || (f.cost && f.cost.as_of));
        if (!Number.isNaN(next.valueOf())) {
          next.setDate(next.getDate() + Number(f.review_cycle_days));
          if (next.valueOf() < Date.now()) {
            warnings.push(`fact "${f.id}" review DUE since ${next.toISOString().slice(0, 10)} (re-verify now)`);
          }
        }
      }
    }
    if (Array.isArray(f.mention)) {
      for (const slug of f.mention) {
        const md = join(ROOT, 'src/content/guides', `${slug}.md`);
        if (!existsSync(md)) {
          warnings.push(`fact "${f.id}" mentions guide "${slug}" which does not exist`);
          continue;
        }
        const num = NUM(f.value);
        const body = readFileSync(md, 'utf8').replace(/[,\s\u00a0]/g, '');
        if (num && !body.includes(num)) {
          warnings.push(`fact "${f.id}" value (${f.value}) not quoted in guide "${slug}" — body/fact drift?`);
        }
      }
    }
  }
  return volatileCount === 0 ? 'no volatile facts (empty skeleton)' : `${volatileCount} volatile facts, ${warnings.length} warning(s) so far`;
});

// ---------- 13. i18n closure ----------

check('i18n: locale statuses consistent with built routes', () => {
  const locales = siteLocales();
  const def = siteDefaultLocale();
  assert(locales.length > 0, 'no locale entries found in site.config.ts');
  const set = routes();
  for (const l of locales) {
    const route = l.code === def ? '/' : `/${l.code}/`;
    const built = set.has(route);
    if (l.status === 'active') {
      assert(built, `locale "${l.code}" is active but ${route} is not built`);
    } else {
      assert(!built, `locale "${l.code}" is ${l.status} but ${route} IS built — planned locales must not render`);
    }
  }
  assert(
    locales.find((l) => l.code === def)?.status === 'active',
    `defaultLocale "${def}" must be active`,
  );
  return locales.map((l) => `${l.code}:${l.status}`).join(', ');
});

check('i18n: hreflang closure (multi-locale only)', () => {
  const locales = siteLocales();
  const def = siteDefaultLocale();
  const active = locales.filter((l) => l.status === 'active');
  if (active.length <= 1) return `single active locale (${def}) — hreflang set not applicable`;
  const htmlFiles = allFiles(['dist'], ['.html']);
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    for (const l of active) {
      assert(
        html.includes(`hreflang="${l.code}"`) || !html.includes('hreflang='),
        `${relative(ROOT, file)}: incomplete hreflang set (missing ${l.code})`,
      );
    }
    for (const l of locales) {
      if (l.status === 'active') continue;
      assert(!html.includes(`hreflang="${l.code}"`), `${relative(ROOT, file)}: planned locale ${l.code} must not appear in hreflang`);
    }
  }
  return `${active.length} active locales cross-checked`;
});

// ---------- 14. on-demand rendering ----------

check('on-demand: empty directories leave no markup', () => {
  const businesses = readJson(join(ROOT, 'src/data/businesses.json')).businesses;
  const zones = readJson(join(ROOT, 'src/data/stay_zones.json')).zones;
  const offers = readJson(join(ROOT, 'src/data/stay_offers.json')).offers;
  const htmlFiles = allFiles(['dist'], ['.html']);
  const problems = [];

  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const rel = relative(ROOT, file);
    if (businesses.length === 0 && html.includes('business-card')) {
      problems.push(`${rel}: business cards rendered with empty directory`);
    }
    if (zones.length === 0 && html.includes('stay-zone ')) {
      problems.push(`${rel}: zone comparison rendered with empty stay_zones`);
    }
    if (offers.length === 0 && html.includes('stay-offer ')) {
      problems.push(`${rel}: offers rendered with empty stay_offers`);
    }
    // The partner-with-us page itself is allowed to exist (template),
    // but no OTHER page may link to it while the directory is empty.
    if (businesses.length === 0 && !rel.includes('partner-with-us') && html.includes('href="/partner-with-us/"')) {
      problems.push(`${rel}: links to /partner-with-us/ while directory is empty`);
    }
  }
  assert(existsSync(join(DIST, 'partner-with-us', 'index.html')), '/partner-with-us/ route template missing from build');
  assert(problems.length === 0, problems.join('; '));
  return 'directory markup matches data emptiness; /partner-with-us/ template present';
});

// ---------- 15. self-link hygiene ----------

check('self-links: strip/chain blocks never link to the current page', () => {
  const htmlFiles = allFiles(['dist'], ['.html']);
  const problems = [];
  // 'internal-links' is a double-guard: the component already filters
  // self-links at render time; this catches a component regression.
  const BLOCKS = ['latest-guides', 'related-by-entity', 'decision-chain', 'internal-links'];
  for (const file of htmlFiles) {
    const rel = relative(DIST, file).split(sep);
    rel.pop(); // index.html
    const pagePath = rel.length === 0 ? '/' : `/${rel.join('/')}/`;
    const html = readFileSync(file, 'utf8');
    for (const cls of BLOCKS) {
      const re = new RegExp(`<(?:section|nav) class="${cls}["\\s][\\s\\S]*?</(?:section|nav)>`);
      const m = html.match(re);
      if (!m) continue;
      if (m[0].includes(`href="${pagePath}"`)) {
        problems.push(`${relative(ROOT, file)}: ${cls} block links to its own page`);
      }
    }
  }
  assert(problems.length === 0, problems.join('; '));
  return `${htmlFiles.length} pages scanned, no self-links in strip/chain blocks`;
});

// ---------- 16. semantic landmarks + media micro-semantics ----------

check('landmarks: every page has header/main/footer/nav[aria-label]', () => {
  const htmlFiles = allFiles(['dist'], ['.html']);
  const problems = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const rel = relative(ROOT, file);
    if (!/<header[\s>]/.test(html)) problems.push(`${rel}: no <header>`);
    if (!/<main[\s>]/.test(html)) problems.push(`${rel}: no <main>`);
    if (!/<footer[\s>]/.test(html)) problems.push(`${rel}: no <footer>`);
    if (!/<nav[^>]*aria-label=/i.test(html)) problems.push(`${rel}: no <nav aria-label>`);
    // figures must carry their caption (credit/license stays visible)
    const figures = html.match(/<figure[\s\S]*?<\/figure>/g) || [];
    for (const fig of figures) {
      if (!/<figcaption[\s>]/.test(fig)) problems.push(`${rel}: <figure> without <figcaption>`);
    }
  }
  assert(problems.length === 0, problems.join('; '));
  return `${htmlFiles.length} pages: header/main/footer/nav present, figures captioned`;
});

// ---------- 17. GEO entity: quick-facts double-write + footer anchors ----------

check('geo: quick_facts double-written into HTML <dl> and JSON-LD', () => {
  const d = readJson(join(ROOT, 'src/data/destination.json'));
  const facts = (d.quick_facts ?? []).filter((f) => f.value && String(f.value).trim());
  if (facts.length === 0) return 'no quick facts (empty skeleton)';
  const home = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert(home.includes('class="quick-facts"'), 'home page missing the quick-facts <dl> block');
  const needle = String(facts[0].value).trim().slice(0, 25);
  // Both sides of the double-write are checked against CLEAN extracts: the
  // visible side strips ld+json scripts, the machine side is script bodies only.
  const visibleOnly = home.replace(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, '');
  assert(visibleOnly.includes(needle), `quick fact "${needle}" not visible in home HTML`);
  // ld+json script BODIES only (same extraction discipline as the FAQ gate)
  const ld = [...home.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1])
    .join('\n');
  assert(
    ld.includes('TouristDestination') && ld.includes(needle),
    'quick facts missing from home TouristDestination JSON-LD (double-write broken)',
  );
  return `${facts.length} quick facts visible + machine-readable`;
});

check('geo: footer trust anchors resolve to built routes', () => {
  const built = routes();
  const htmlFiles = allFiles(['dist'], ['.html']);
  const problems = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const m = html.match(/<ul class="site-footer__anchors">[\s\S]*?<\/ul>/);
    if (!m) continue;
    for (const href of [...m[0].matchAll(/href="([^"]+)"/g)].map((x) => x[1])) {
      if (href !== '/llms.txt' && !built.has(href)) {
        problems.push(`${relative(ROOT, file)}: footer anchor "${href}" is not a built route`);
      }
    }
  }
  assert(problems.length === 0, problems.join('; '));
  return 'footer trust anchors all resolve (or block absent)';
});

// ---------- 18. AI verbosity radar ----------

let _lintRules = null;
// Tamper baseline (P2-5): the jargon list is an INTERCEPTION LIST, not a
// suggestion. A derived AI must not be able to delete its way to a green
// build — if any baseline word disappears from lint-rules.json, the build
// fails here. Extending the list stays free; shrinking it is a bypass.
const JARGON_BASELINE = [
  'SPO', 'SSoT', 'Unexamined', 'Probable', 'Conflicting', 'CURRENT',
  'F1', 'F2', 'F3', 'F4', 'F5', 'F6',
  'payload', 'fallback', 'schema', 'source_url', 'verified_at', 'review_cycle_days',
  'TODO', 'TBD', '[insert', 'lorem ipsum',
];

function lintRules() {
  if (_lintRules) return _lintRules;
  const path = join(ROOT, 'scripts/lint-rules.json');
  if (!existsSync(path)) {
    throw new Error('scripts/lint-rules.json missing — the copy radar needs its rules file');
  }
  const rules = readJson(path);
  for (const key of ['internal_jargon', 'ai_cliches', 'defensive_hedging']) {
    assert(rules[key] && Array.isArray(rules[key].words), `lint-rules.json: ${key}.words missing`);
  }
  const words = rules.internal_jargon.words;
  const missing = JARGON_BASELINE.filter((w) => !words.includes(w));
  assert(
    missing.length === 0,
    `lint-rules.json: jargon baseline broken — word(s) removed: ${missing.join(', ')}. Restoring is mandatory (deleting words is a gate bypass, not a fix).`,
  );
  const locked = rules.internal_jargon.case_sensitive_words ?? [];
  const unknown = locked.filter((w) => !words.includes(w));
  assert(unknown.length === 0, `lint-rules.json: case_sensitive_words not present in words: ${unknown.join(', ')}`);
  _lintRules = rules;
  return rules;
}

/**
 * Decode the HTML entities Astro bakes into output text (&#39; etc.).
 * Without this, any radar rule containing an apostrophe or quote can NEVER
 * match (`whether you&#39;re a` stayed invisible to the rules — a rule that
 * looks alive but never fires).
 */
function decodeEntities(s) {
  return s
    .replace(/&#x27;|&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ');
}

/**
 * Attribute values the visible-text radar must also see: a jargon leak
 * hidden in alt/title/aria-label/data-* disappears under tag-stripping,
 * so attribute text is extracted separately and folded into the scan.
 */
const ATTR_TEXT_RE = /\b(?:alt|title|aria-label|data-[a-z][a-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

function attributeTextOf(html) {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const parts = [];
  let m;
  ATTR_TEXT_RE.lastIndex = 0;
  while ((m = ATTR_TEXT_RE.exec(stripped)) !== null) parts.push(m[1] ?? m[2] ?? '');
  return decodeEntities(parts.join(' '));
}

/** The text a human reader actually sees: no scripts, styles, comments, tags;
 *  HTML entities decoded; attribute values folded in. */
function visibleTextOf(html) {
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u2019\u2018]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
  return `${decodeEntities(body)} ${attributeTextOf(html)}`.replace(/\s+/g, ' ');
}

/**
 * Legal fact-status badges (the FactTable UI): their lowercase state text is
 * sanctioned visible UI under the fact-status discipline, so they are
 * stripped BEFORE matching. Everything outside a badge matches regardless
 * of casing — Title-case, ALL-CAPS or attribute-borne leaks all fail now.
 */
const FACT_BADGE_RE = /<span class="badge badge--(?:probable|conflicting|verified)">[^<]*<\/span>/gi;

function wordRegex(word, caseSensitive) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = /^\w+$/.test(word) ? `\\b${escaped}\\b` : escaped;
  return new RegExp(body, caseSensitive ? 'g' : 'gi');
}

check('copy radar: internal jargon never reaches a public page (fail)', () => {
  const rules = lintRules();
  const words = rules.internal_jargon.words;
  const caseLocked = new Set(rules.internal_jargon.case_sensitive_words ?? []);
  const htmlFiles = allFiles(['dist'], ['.html']);
  const problems = [];
  for (const file of htmlFiles) {
    // strip the sanctioned fact-status badges first, then scan the rest:
    // any casing, visible text or attribute value must be clean
    const text = visibleTextOf(readFileSync(file, 'utf8').replace(FACT_BADGE_RE, ' '));
    for (const word of words) {
      const sensitive = rules.internal_jargon.case_sensitive === true || caseLocked.has(word);
      const count = (text.match(wordRegex(word, sensitive)) || []).length;
      if (count > 0) problems.push(`${relative(ROOT, file)}: "${word}" ×${count}`);
    }
  }
  assert(problems.length === 0, `internal jargon leaked to public pages:\n  ${problems.join('\n  ')}`);
  return `${htmlFiles.length} pages scanned against ${words.length} jargon terms (case-insensitive, attribute-aware), 0 hits`;
});

check('copy radar: AI cliches & defensive hedging (warn)', () => {
  const rules = lintRules();
  const htmlFiles = allFiles(['dist'], ['.html']);
  const high = [];
  const singles = {};
  for (const file of htmlFiles) {
    const text = visibleTextOf(readFileSync(file, 'utf8'));
    const rel = relative(ROOT, file);
    for (const group of ['ai_cliches', 'defensive_hedging']) {
      const rule = rules[group];
      const caseSensitive = rule.case_sensitive === true;
      const at = rule.highlight_at ?? 2;
      for (const word of rule.words) {
        const count = (text.match(wordRegex(word, caseSensitive)) || []).length;
        if (count === 0) continue;
        if (count >= at) {
          high.push(`${group} · ${rel}: "${word}" ×${count}`);
        } else if (rule.report_single_hits) {
          singles[word] = (singles[word] || 0) + 1;
        }
      }
    }
  }
  for (const h of high) warnings.push(`copy radar [HIGH] ${h} — rewrite with concrete names/numbers/trade-offs`);
  const singleSummary = Object.entries(singles);
  if (singleSummary.length > 0) {
    warnings.push(
      `copy radar: single-hit cliche words — ${singleSummary.map(([w, c]) => `"${w}" ×${c}`).join(', ')}`,
    );
  }
  return `${htmlFiles.length} pages scanned; ${high.length} highlighted, ${singleSummary.length} single-hit term(s)`;
});

// ---------- 19. verified-facts feed consistency ----------

check('feed: /data/verified-facts.json agrees with source and rendered pages', () => {
  const feedPath = join(DIST, 'data', 'verified-facts.json');
  assert(existsSync(feedPath), 'dist/data/verified-facts.json missing');
  const feed = readJson(feedPath);
  assert(Array.isArray(feed.facts) && Array.isArray(feed.volatile), 'feed needs facts[] and volatile[]');
  const srcFacts = readJson(join(ROOT, 'src/data/facts.json')).filter((f) => f.status !== 'unexamined');
  assert(
    feed.facts.length === srcFacts.length,
    `feed has ${feed.facts.length} facts but source has ${srcFacts.length} publishable`,
  );
  const volatileCount = readJson(join(ROOT, 'src/data/volatile_facts.json')).volatile_facts?.length ?? 0;
  assert(
    feed.volatile.length === volatileCount,
    `feed has ${feed.volatile.length} volatile rows but source has ${volatileCount}`,
  );
  if (feed.facts.length === 0 && feed.volatile.length === 0) return 'empty feed (empty skeleton)';
  // every feed value must be visible on SOME built page — a value that exists
  // only in the feed has no rendered anchor, so nobody can verify it in context
  const htmlFiles = allFiles(['dist'], ['.html']);
  const pageTexts = htmlFiles.map((file) => visibleTextOf(readFileSync(file, 'utf8')));
  const problems = [];
  for (const row of [...feed.facts, ...feed.volatile]) {
    const needle = String(row.value).trim().slice(0, 25);
    if (!needle) continue;
    if (!pageTexts.some((t) => t.includes(needle))) {
      const kind = feed.facts.includes(row) ? 'fact' : 'volatile';
      problems.push(`${kind} "${row.id}" value "${needle}…" not rendered on any page (feed floats unanchored)`);
    }
  }
  assert(problems.length === 0, problems.join('; '));
  return `${feed.facts.length} facts + ${feed.volatile.length} volatile rows anchored to rendered pages`;
});

// ---------- 20. volatile_facts schema (reserved D1 layer) ----------

check('schema: volatile_facts.json (D1 registry contract)', () => {
  const rows = readJson(join(ROOT, 'src/data/volatile_facts.json')).volatile_facts ?? [];
  if (rows.length === 0) return 'empty (reserved until D1 lands)';
  const CATS = ['price', 'fee', 'schedule', 'hours'];
  for (const r of rows) {
    assert(r.id, 'volatile row missing id');
    assert(CATS.includes(r.category), `volatile ${r.id}: category must be one of ${CATS.join('|')}`);
    assert(typeof r.value_display === 'string' && r.value_display.trim(), `volatile ${r.id}: value_display required`);
    assert(
      typeof r.source_url === 'string' && r.source_url.trim(),
      `volatile ${r.id}: source_url REQUIRED (single source: the D1 registry)`,
    );
    const verified = parseIsoDate(r.verified_at, `volatile ${r.id}.verified_at`);
    assert(
      Number(r.review_cycle_days) > 0,
      `volatile ${r.id}: review_cycle_days must be a positive number (timeliness is derived, not hand-flagged)`,
    );
    const next = parseIsoDate(r.next_review_at, `volatile ${r.id}.next_review_at`);
    const expected = new Date(verified.valueOf());
    expected.setDate(expected.getDate() + Number(r.review_cycle_days));
    assert(
      Math.abs(expected.valueOf() - next.valueOf()) < DAY_MS,
      `volatile ${r.id}: next_review_at (${r.next_review_at}) != verified_at + ${r.review_cycle_days}d`,
    );
    if (next.valueOf() < Date.now()) {
      warnings.push(`volatile fact "${r.id}" review OVERDUE since ${r.next_review_at} (re-verify via sync-d1)`);
    }
  }
  return `${rows.length} volatile rows well-formed (timeliness derived from next_review_at)`;
});

// ---------- report ----------

console.log(checks.join('\n'));
if (warnings.length > 0) {
  console.log('\nWarnings (do not block, but fix soon):');
  for (const w of warnings) console.log('warn ' + w);
}
if (errors.length > 0) {
  console.error('\n' + errors.join('\n'));
  console.error(`\n${errors.length} check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} checks passed${warnings.length ? ` with ${warnings.length} warning(s)` : ''}.`);
