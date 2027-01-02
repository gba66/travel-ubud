/**
 * Site identity — the ONLY place a derived site declares who it is.
 * Fill this in per destination; every value here is a neutral placeholder.
 */
export interface SiteConfig {
  /** Public site name (brand-first, 1-3 words). */
  name: string;
  /** Production origin, no trailing slash. Overridden by SITE_URL env at build. */
  domain: string;
  defaultLocale: string;
  /**
   * Locale rollout — data-driven, GSC-gap driven (NEVER machine-translate everything on day one).
   * status: `active` (in nav/sitemap, needs real content + its own route)
   *         `planned` (not rendered, not indexed — flip to active only with real localized content)
   *         `noindex` (kept out of indexes deliberately)
   * `shared_facts_ref` points at the shared fact layer so all locales quote ONE verified fact source.
   */
  locales: { code: string; status: 'active' | 'planned' | 'noindex'; shared_facts_ref?: string }[];
  /**
   * Destination archetype — shapes home-page emphasis (component order/visibility only,
   * never forces content). island: utility-first (ferries/season windows);
   * landmark: destination-first; town-region: stay-zone-first.
   */
  archetype: 'island' | 'landmark' | 'town-region';
  /** Affiliate platforms this site actually uses, e.g. ["getyourguide", "viator"]. */
  affiliate_platforms: string[];
  /**
   * Commerce pacing: hard cap on commercial modules per page (affiliate slots +
   * business cards), enforced as a FAIL gate in check.mjs. Default 3 — tune per
   * site after first-page/conversion data, never above 5.
   */
  commerce: { max_commercial_per_page: number };
  /**
   * Internal-linking strategy (SEO): counts are defaults, per-component overridable.
   * `page_latest_count` applies ONLY on guide-index and destination pages and
   * always excludes the current page (no self-links). `enforce_decision_chain`
   * renders the fixed decision-chain nav on section pages.
   */
  internal_links: {
    home_latest_count: number;
    page_latest_count: number;
    related_by_entity_count: number;
    enforce_decision_chain: boolean;
  };
  /** Destination utility type for the UtilityWidget slot, e.g. "none" | "ferry" | "season". */
  utility_type: string;
  turnstile: {
    /** Gate stays unrendered until a real site key is configured. */
    enabled: boolean;
    site_key: string;
  };
  /** Newsletter/subscribe block: stays hidden until a backend is wired per site. */
  features: { subscribe: boolean };
  robots: {
    /** Training-only crawlers (GPTBot/ClaudeBot/CCBot/Applebot-Extended). Search-citability crawlers are always allowed. */
    allow_training_crawlers: boolean;
  };
  /**
   * Launch posture. `noindex` (DEFAULT until launch is confirmed): every page
   * emits `<meta name="robots" content="noindex, nofollow">`, robots.txt is a
   * wildcard `Disallow: /` with the Sitemap line withheld, and the sitemap
   * <link> is dropped from the head. Flip to `public` ONLY at launch —
   * check.mjs enforces the four-way consistency (meta robots × robots.txt ×
   * sitemap link × every built page) so the two ends can never disagree.
   */
  launch: { indexing: 'noindex' | 'public' };
  /** Process-doc 06 §3 Brand Identity Record — required fields for each derived site. */
  brand: {
    tagline: string;
    audience: string;
    positioning: string;
    feel: string[];
    avoid: string[];
    /** How this site differs from sibling sites in the network. */
    differentiation: string;
    /**
     * 1-2 sentence declaration rendered at the top of the footer and used as
     * Organization.description in JSON-LD. Declare who you are and what you
     * verify — this is the site-level semantic anchor AI crawlers read first.
     */
    statement: string;
    /** Organization.sameAs — official profiles / network site URLs. */
    same_as: string[];
    /**
     * Brand SPO triples (citation ownership). The subject is ALWAYS site.name
     * (injected at render time — never typed into data). Keep predicates
     * factual and restrained: "tracks", "verifies" — no marketing voice.
     */
    triples: { predicate: string; object: string }[];
    /**
     * Footer hard anchors (About / Editorial Policy / Affiliate Disclosure /
     * Partner With Us / llms.txt). Every href MUST resolve to a built route
     * or /llms.txt — enforced by check.mjs. Add the link only after the
     * page exists.
     */
    links: { href: string; label: string }[];
  };
}

export const site: SiteConfig = {
  name: 'Ubud Travel Guide',
  domain: 'https://example-ubud-site.com',
  defaultLocale: 'en',
  locales: [{ code: 'en', status: 'active', shared_facts_ref: 'src/data' }],
  archetype: 'town-region',
  affiliate_platforms: [],
  commerce: { max_commercial_per_page: 3 },
  internal_links: {
    home_latest_count: 3,
    page_latest_count: 3,
    related_by_entity_count: 3,
    enforce_decision_chain: true,
  },
  utility_type: 'none',
  turnstile: { enabled: false, site_key: '' },
  features: { subscribe: false },
  robots: { allow_training_crawlers: false },
  // Pre-launch: whole site withheld from search indexes. Flip to 'public'
  // only after launch review, then rerun `npm run verify`.
  launch: { indexing: 'noindex' },
  brand: {
    tagline: 'Ubud\'s cultural heart, verified day by day',
    audience: '',
    positioning: '',
    feel: [],
    avoid: [],
    differentiation: '',
    statement: 'An independent travel guide verifying Ubud\'s sights, food, access and base areas against official sources, with check dates shown.',
    same_as: [],
    triples: [
      { predicate: 'catalogues', object: 'Ubud sights, food, access routes and stay areas from official sources' },
      { predicate: 'shows', object: 'a source link and check date beside each verified fact' },
    ],
    links: [
      // Only /llms.txt exists in the blank skeleton. Add About / Editorial
      // Policy / Affiliate Disclosure / Partner With Us links HERE ONLY after
      // the page exists — footer anchors are route-gated by check.mjs, and
      // /partner-with-us/ additionally gated by the empty-directory rule.
      { href: '/llms.txt', label: 'Site index for AI crawlers (llms.txt)' },
    ],
  },
};

/** Resolved origin used by canonical/sitemap/llms.txt. */
export const siteOrigin = (process.env.SITE_URL ?? site.domain).replace(/\/+$/, '');

/** Locales that are live (nav/sitemap/hreflang candidates). */
export function activeLocales() {
  return site.locales.filter((l) => l.status === 'active').map((l) => l.code);
}
