import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * Guides are plain markdown files (no MDX dependency).
 * Each guide must lead with an answer-first paragraph — enforced by schema presence
 * and surfaced in layouts via the AnswerFirst component.
 *
 * Editorial accountability fields (all optional so a blank skeleton builds):
 *  - author: who wrote/compiled the guide
 *  - verified_by: who checked claims against first-party sources
 *  - changelog: 1-3 dated lines, e.g. "checked 2026-2027 high-season ferry schedule"
 *  - logistics: route feasibility notes (transfer time, last-service risk, weather fallback)
 *  - skip_if: editorial honesty — who this guide is NOT for
 */
const changelogEntry = z.object({
  date: z.coerce.date(),
  note: z.string().min(1),
});

const logisticsEntry = z.object({
  route: z.string().min(1),
  transfer_time: z.string().optional(),
  last_service_risk: z.string().optional(),
  weather_fallback: z.string().optional(),
});

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    /** The declarative answer paragraph, placed before the first H2. */
    answer_first: z.string().min(1),
    /** Optional pillar keyword this guide competes for. */
    pillar: z.string().optional(),
    /** Optional entity id from src/data/entities.json for RelatedEntities. */
    entity: z.string().optional(),
    pubDate: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    /** Editorial authorship split from verification. */
    author: z.string().optional(),
    verified_by: z.string().optional(),
    /** Silent-deay killer: visible 1-3 line update record. */
    changelog: z.array(changelogEntry).max(3).optional(),
    /** Can this actually be walked? Transfer/last-service/weather slots. */
    logistics: z.array(logisticsEntry).optional(),
    /** Who should NOT follow this guide (optional, never auto-generated). */
    skip_if: z.string().optional(),
  }),
});

export const collections = { guides };
