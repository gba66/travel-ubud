import { site, siteOrigin } from '../config/site.config';

/** Absolute URL with trailing slash for a site path like `/destinations/foo/`. */
export function absoluteUrl(path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${siteOrigin}${p.endsWith('/') ? p : `${p}/`}`;
}

/** Canonical URL — one address per page, wrong addresses are never 308'd away. */
export function canonicalUrl(path: string): string {
  return absoluteUrl(path);
}

export interface PageMeta {
  title: string;
  description: string;
  path: string;
  /** OG image path or URL; falls back to none (no fake assets). */
  image?: string | null;
  /** For guides. */
  publishedTime?: Date;
  modifiedTime?: Date;
  type?: 'website' | 'article';
}

export function pageMeta(meta: PageMeta) {
  const canonical = canonicalUrl(meta.path);
  const ogImage = meta.image
    ? meta.image.startsWith('http')
      ? meta.image
      : absoluteUrl(meta.image)
    : undefined;
  return {
    siteName: site.name,
    title: meta.title,
    description: meta.description,
    canonical,
    ogType: meta.type ?? 'website',
    publishedTime: meta.publishedTime?.toISOString(),
    modifiedTime: meta.modifiedTime?.toISOString(),
    ogImage,
    locale: site.defaultLocale,
  };
}
