/**
 * Anti-homogenization theme switch.
 * A derived site picks ONE theme pack and may override layout knobs.
 * Theme packs only swap design tokens (L1) + a few structural classes;
 * component contracts never change.
 */
export type ThemeId = 'editorial-mag' | 'practical-guide' | 'portal-index';

export interface ThemeConfig {
  theme: ThemeId;
  overrides: {
    /** Hero treatment on the home page. */
    hero: 'editorial' | 'compact' | 'index';
    /** Card visual variant for entity/affiliate cards. */
    cardStyle: 'a' | 'b';
    /**
     * Home page section order; empty array = follow the site archetype default
     * (see lib/sections.ts). Unknown keys are ignored.
     */
    sectionOrder: string[];
  };
}

export const theme: ThemeConfig = {
  theme: 'editorial-mag',
  overrides: {
    hero: 'editorial',
    cardStyle: 'a',
    // Glance facts are presented as journal stamps in the hero.
    sectionOrder: ['answer', 'quick-facts', 'destination', 'collections', 'featured', 'utility', 'stay', 'latest', 'subscribe'],
  },
};
