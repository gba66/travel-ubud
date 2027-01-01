/**
 * Home-page section orchestration, keyed by destination archetype.
 * The archetype changes EMPHASIS (order/visibility) — it never forces a
 * destination to fill every section; empty data renders nothing per slot.
 */
import type { SiteConfig } from '../config/site.config';

export const SECTION_KEYS = [
  'answer',
  'glance',
  'quick-facts',
  'destination',
  'collections',
  'stay',
  'featured',
  'utility',
  'latest',
  'subscribe',
] as const;

const ARCHETYPE_DEFAULTS: Record<SiteConfig['archetype'], string[]> = {
  // Utility first: ferries / season windows are the repeat-visit hook.
  island: ['answer', 'glance', 'quick-facts', 'collections', 'utility', 'destination', 'stay', 'featured', 'latest', 'subscribe'],
  // Destination story first, commerce second.
  landmark: ['answer', 'glance', 'quick-facts', 'destination', 'collections', 'featured', 'utility', 'stay', 'latest', 'subscribe'],
  // Where-to-stay decision (zones) is the core value for town/region sites.
  'town-region': ['answer', 'glance', 'quick-facts', 'destination', 'collections', 'stay', 'featured', 'utility', 'latest', 'subscribe'],
};

export function homeSections(overrides: string[], archetype: SiteConfig['archetype']): string[] {
  const order = overrides.length > 0 ? overrides : ARCHETYPE_DEFAULTS[archetype];
  const known = new Set<string>(SECTION_KEYS);
  return order.filter((key) => known.has(key));
}
