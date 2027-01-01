#!/usr/bin/env node
/**
 * Owner of src/data/volatile_facts.json — pulls volatile atomic facts from
 * the unified D1 registry and overwrites the file wholesale (safe: every
 * row in that file has exactly one source, the D1 table).
 *
 * RED LINE 3: this script runs WITHOUT credentials in CI / Workers Builds
 * by design. No credentials => it MUST skip with a visible warning and
 * exit 0 — never fail the build, never fake data. With credentials it
 * syncs for real via the Cloudflare REST API.
 *
 * Credentials (all three required, from env):
 *   CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, D1_DATABASE_ID
 *
 * The D1 table shape this script expects (volatile_facts):
 *   id, category, value_display, numeric_val?, currency?, source_url,
 *   verified_at, review_cycle_days, next_review_at
 * Gate 20 in scripts/check.mjs validates the written file.
 */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const TARGET = join(ROOT, 'src/data/volatile_facts.json');

if (!existsSync(TARGET)) {
  console.warn('[sync-d1] src/data/volatile_facts.json missing — nothing to sync');
  process.exit(0);
}

const previous = (() => {
  try {
    return JSON.parse(readFileSync(TARGET, 'utf8'));
  } catch {
    return {};
  }
})();

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, D1_DATABASE_ID } = process.env;
if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN || !D1_DATABASE_ID) {
  const localRows = previous.volatile_facts?.length ?? 0;
  console.warn(
    `[sync-d1] SKIPPED — no D1 credentials in env; ${localRows} local volatile row(s) left untouched. ` +
      'Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and D1_DATABASE_ID to enable syncing.',
  );
  process.exit(0);
}

const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/d1/database/${D1_DATABASE_ID}/query`;
const res = await fetch(url, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
    'content-type': 'application/json',
  },
  body: JSON.stringify({ sql: 'SELECT * FROM volatile_facts ORDER BY id' }),
});

if (!res.ok) {
  console.error(`[sync-d1] D1 query failed with HTTP ${res.status}`);
  process.exit(1);
}
const json = await res.json();
if (!json.success) {
  console.error(`[sync-d1] D1 query rejected: ${JSON.stringify(json.errors)}`);
  process.exit(1);
}

const pulled = (json.result?.[0]?.results ?? []).map((r) => ({ ...r }));
writeFileSync(TARGET, `${JSON.stringify({ ...previous, volatile_facts: pulled }, null, 2)}\n`);
console.log(`[sync-d1] wrote ${pulled.length} volatile row(s) from D1 to src/data/volatile_facts.json.`);
