/**
 * llms.txt v2.1: H1 + blockquote summary + `Base URL:` line + `###` answer
 * layers (The short answer / Key numbers) + H2 sections with relative links.
 * Plain text; no marketing copy, no unverified claims. Draft guides excluded.
 */
import destination from '../data/destination.json';
import { getCollection } from 'astro:content';
import { site } from '../config/site.config';

interface GlanceItem {
  label: string;
  value: string;
  as_of?: string | null;
}

export async function GET() {
  const label = destination.name || site.name;
  const guides = await getCollection('guides', ({ data }) => !data.draft);
  const glance = ((destination as { at_a_glance?: GlanceItem[] }).at_a_glance ?? []) as GlanceItem[];

  const lines: string[] = [];
  lines.push(`# ${label}`);
  lines.push('');
  lines.push(`> ${destination.summary || site.brand.tagline || `${label} travel guide.`}`);
  // Brand SPO triples in natural language — the subject is ALWAYS site.name
  // (citation ownership: the brand ships with the verified data, never as ad copy).
  for (const t of site.brand.triples ?? []) {
    lines.push(`> ${site.name} ${t.predicate} ${t.object}.`);
  }
  lines.push('');
  lines.push(`Base URL: /`);
  lines.push('');

  if (destination.answer_first) {
    lines.push('### The short answer');
    lines.push(destination.answer_first);
    lines.push('');
  }

  if (glance.length > 0) {
    lines.push('### Key numbers');
    for (const c of glance) {
      lines.push(`- ${c.label}: ${c.value}${c.as_of ? ` (as of ${c.as_of})` : ''}`);
    }
    lines.push('');
  }

  lines.push('## Sections');
  lines.push('');
  lines.push('- [Guides](/guides/): In-depth travel guides');
  lines.push('- [Things to do](/things-to-do/): Attractions and tours');
  lines.push('- [Where to stay](/where-to-stay/): Accommodation');
  lines.push('- [Getting here](/getting-here/): Transport options');
  lines.push('- [When to visit](/when-to-visit/): Season guidance');
  lines.push('- [Verified facts feed](/data/verified-facts.json): Machine-readable atomic facts with sources and check dates');
  lines.push('');

  if (guides.length > 0) {
    lines.push('## Guides');
    lines.push('');
    for (const g of guides) {
      lines.push(`- [${g.data.title}](/guides/${g.id}/): ${g.data.description}`);
    }
    lines.push('');
  }

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
