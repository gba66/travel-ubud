/**
 * Fact verification gate (process-doc 00).
 * `unexamined` facts are NEVER published — they fail the build in check.mjs
 * and are also filtered here so a stray entry cannot reach a page.
 */
export type FactStatus = 'verified' | 'probable' | 'conflicting' | 'unexamined';

export interface RawFact {
  id: string;
  label: string;
  value: string;
  status: string;
  source_url?: string | null;
  checked_on?: string | null;
  note?: string | null;
}

export function isUnexamined(fact: RawFact): boolean {
  return fact.status === 'unexamined';
}

/** Facts safe to publish: verified / probable / conflicting (with explicit note). */
export function publishableFacts<T extends RawFact>(facts: T[]): T[] {
  return facts.filter((f) => f.status !== 'unexamined');
}

export function hasConflicting<T extends RawFact>(facts: T[]): boolean {
  return facts.some((f) => f.status === 'conflicting');
}
