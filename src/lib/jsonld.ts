/**
 * JSON-LD builders. Components never hand-write JSON — everything goes
 * through here so escaping is applied in exactly one place.
 *
 * Escaping hardening (learned from shikokutrip practice): JSON inside
 * <script type="application/ld+json"> is raw HTML-embedded text; `<`, `>`,
 * `&`, U+2028, U+2029 must be escaped so that no `</script>` or entity
 * smuggling can occur from data-sourced strings.
 */

const ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/** Serialize a JSON-LD node with HTML-safe escaping. */
export function jsonldSerialize(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => ESCAPES[c]);
}

export function websiteJsonLd(origin: string, name: string) {
  return {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    url: `${origin}/`,
    name,
    inLanguage: 'en',
  };
}

export function organizationJsonLd(
  origin: string,
  name: string,
  tagline: string,
  opts?: { statement?: string; sameAs?: string[] },
) {
  return {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name,
    url: `${origin}/`,
    description: opts?.statement || tagline || undefined,
    ...(opts?.sameAs && opts.sameAs.length > 0 ? { sameAs: opts.sameAs } : {}),
  };
}

export function breadcrumbJsonLd(origin: string, items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: `${origin}${item.path}`,
    })),
  };
}

export function faqJsonLd(faqs: { question: string; answer: string }[]) {
  if (faqs.length === 0) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

export function articleJsonLd(opts: {
  origin: string;
  path: string;
  headline: string;
  description: string;
  datePublished: Date;
  dateModified?: Date;
  authorName: string;
}) {
  return {
    '@type': 'Article',
    '@id': `${opts.origin}${opts.path}#article`,
    headline: opts.headline,
    description: opts.description,
    datePublished: opts.datePublished.toISOString(),
    dateModified: (opts.dateModified ?? opts.datePublished).toISOString(),
    author: { '@type': 'Organization', name: opts.authorName },
    publisher: { '@id': `${opts.origin}/#organization` },
    mainEntityOfPage: `${opts.origin}${opts.path}`,
    inLanguage: 'en',
  };
}

/**
 * TouristDestination / Place for the destination overview page.
 * Facts (SPO table) are mirrored as `about`/`subjectOf` — the visible HTML
 * and JSON-LD are generated from the same data file (double-write discipline).
 *
 * Entity disambiguation: quick_facts entries are double-written as
 * `additionalProperty` (machine-readable keys), coordinates become `geo`,
 * and the administrative region joins `containedInPlace` next to the country.
 */
export function touristDestinationJsonLd(opts: {
  origin: string;
  path: string;
  name: string;
  description: string;
  country?: string;
  lat?: number;
  lng?: number;
  /** quick_facts double-write: {name: machine key, value: displayed value}. */
  additionalProperties?: { name: string; value: string }[];
  /** Administrative region from quick_facts (key="region"). */
  containedInPlaceName?: string;
}) {
  const geo =
    typeof opts.lat === 'number' && typeof opts.lng === 'number'
      ? { geo: { '@type': 'GeoCoordinates', latitude: opts.lat, longitude: opts.lng } }
      : {};
  const containedIn = [
    ...(opts.containedInPlaceName ? [{ '@type': 'Place', name: opts.containedInPlaceName }] : []),
    ...(opts.country ? [{ '@type': 'Place', name: opts.country }] : []),
  ];
  return {
    '@type': 'TouristDestination',
    '@id': `${opts.origin}${opts.path}#destination`,
    name: opts.name,
    description: opts.description,
    ...(containedIn.length === 1
      ? { containedInPlace: containedIn[0] }
      : containedIn.length > 1
        ? { containedInPlace: containedIn }
        : {}),
    ...geo,
    ...(opts.additionalProperties && opts.additionalProperties.length > 0
      ? {
          additionalProperty: opts.additionalProperties.map((p) => ({
            '@type': 'PropertyValue',
            name: p.name,
            value: p.value,
          })),
        }
      : {}),
  };
}

/** Merge nodes into a single @graph, dropping nulls. */
export function graphJsonLd(nodes: (object | null)[]) {
  const graph = nodes.filter((n): n is object => n !== null);
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
