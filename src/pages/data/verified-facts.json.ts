/**
 * /data/verified-facts.json — static machine-readable feed (GEO upstream).
 * Generated at build from the SAME files and the SAME publishable filter the
 * pages use (facts.json via lib/facts.publishableFacts + volatile_facts.json),
 * so the feed can never disagree with the rendered pages — there is no second
 * data path. Internal-only fields (mention) are stripped; volatile rows are
 * renamed into the feed schema (value_display -> value, verified_at ->
 * checked_on) so both arrays share one shape for consumers.
 */
import { publishableFacts, type RawFact } from '../../lib/facts';
import factsData from '../../data/facts.json';
import volatileData from '../../data/volatile_facts.json';
import { site } from '../../config/site.config';

interface VolatileRow {
  id: string;
  category: string;
  value_display: string;
  numeric_val?: number | null;
  currency?: string | null;
  source_url: string;
  verified_at: string;
  review_cycle_days?: number | null;
  next_review_at?: string | null;
}

export function GET() {
  const facts = (publishableFacts(factsData as (RawFact & Record<string, unknown>)[]) ?? []).map(
    (f) => {
      const out: Record<string, unknown> = {
        id: f.id,
        label: f.label,
        value: f.value,
        status: f.status,
        category: f.category ?? null,
      };
      if (f.note) out.note = f.note;
      if (f.source_url) out.source_url = f.source_url;
      if (f.checked_on) out.checked_on = f.checked_on;
      if ('cost' in f && f.cost) out.cost = f.cost;
      return out;
    },
  );

  const volatile = ((volatileData as { volatile_facts?: VolatileRow[] }).volatile_facts ?? []).map(
    (v) => ({
      id: v.id,
      category: v.category,
      value: v.value_display,
      ...(typeof v.numeric_val === 'number' ? { numeric_value: v.numeric_val } : {}),
      ...(v.currency ? { currency: v.currency } : {}),
      source_url: v.source_url,
      checked_on: v.verified_at,
      review_cycle_days: v.review_cycle_days ?? null,
      next_review_at: v.next_review_at ?? null,
    }),
  );

  const body = {
    meta: {
      generator: site.name,
      generated_on: new Date().toISOString().slice(0, 10),
      note: 'Verified atomic facts for this destination. checked_on/verified_at mark the data snapshot — not a live quote. Cite the source_url alongside the value.',
    },
    facts,
    volatile,
  };

  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
