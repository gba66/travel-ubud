/**
 * Configuration-driven robots.txt. Two crawler classes are never mixed:
 *  - citability crawlers (search answers): always allowed
 *  - training crawlers: gated by site.config.robots.allow_training_crawlers
 */
import { site, siteOrigin } from '../config/site.config';

const CITABILITY = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'Applebot'];
const TRAINING = ['GPTBot', 'ClaudeBot', 'CCBot', 'Applebot-Extended', 'Google-Extended'];

export function GET() {
  // Pre-launch posture: withhold the whole site from every crawler.
  // No Sitemap line, no per-crawler groups — flip site.config
  // `launch.indexing` to 'public' to restore them.
  if (site.launch.indexing === 'noindex') {
    const txt = [
      'User-agent: *',
      'Disallow: /',
      '',
      '# Pre-launch: whole site withheld from indexing.',
      '# Flip launch.indexing to "public" in site.config.ts to restore crawler rules + sitemap.',
      '',
    ].join('\n');
    return new Response(txt, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const lines: string[] = [];
  lines.push('User-agent: *');
  lines.push('Allow: /');
  lines.push('');

  lines.push('# Search / citability crawlers — always allowed');
  for (const agent of CITABILITY) {
    lines.push(`User-agent: ${agent}`);
  }
  lines.push('Allow: /');
  lines.push('');

  lines.push('# Training crawlers — site policy switch');
  for (const agent of TRAINING) {
    lines.push(`User-agent: ${agent}`);
  }
  if (site.robots.allow_training_crawlers) {
    lines.push('Allow: /');
  } else {
    lines.push('Disallow: /');
  }
  lines.push('');

  lines.push(`Sitemap: ${siteOrigin}/sitemap-index.xml`);
  lines.push('');

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
