// AI review analysis: turns the Google reviews snapshot of each place into
// "What people love", pros, cons, highlights, "best for" tags and short quotes.
//
// Guard rails:
//  • The model sees only the reviews (and Google's own summary when available) — every
//    claim must be grounded in them; it is told to leave lists empty rather than guess.
//  • Quotes are verified in code to be verbatim substrings of a real review and are cut
//    to ≤ 25 words; anything else is dropped. Each quote keeps its author attribution.
//  • Google returns at most 5 reviews per place, so each insight records how many
//    reviews it is based on and a confidence level, shown on the page.

import { z } from 'zod';
import { CATEGORY_BY_SLUG } from '../config/categories.js';
import { structured, MODEL } from './lib/claude.js';
import { json } from './lib/db.js';
import { hash, pool } from './lib/util.js';

const SYSTEM = `You analyse Google reviews for Insider Island, a Bali local-discovery guide.
Write for travellers deciding where to go. Be specific, neutral and concise (British English).
Rules:
- Use ONLY information stated in the supplied reviews and summary. Never invent dishes, prices, facilities or facts.
- Prefer points mentioned by more than one reviewer; when something comes from a single review, word it softly ("one reviewer mentions…").
- Cons must reflect actual complaints. If reviewers raise none, return an empty list — do not invent weaknesses.
- Do not mention star ratings or review counts; those are displayed separately.
- Each list item is a short phrase (max 12 words), no trailing full stop.
- Quotes must be copied character-for-character from a single review, max 25 words.`;

function schemaFor(category) {
  const tags = Object.keys(category.bestFor);
  return z.object({
    summary: z.string().describe('2 sentences, max 45 words, describing the place as reviewers experience it'),
    what_people_love: z.array(z.string()).max(4),
    pros: z.array(z.string()).max(5),
    cons: z.array(z.string()).max(4),
    highlights: z.object({
      menu: z.array(z.string()).max(4).describe('specific dishes/drinks named by reviewers'),
      atmosphere: z.array(z.string()).max(3),
      service: z.array(z.string()).max(3),
      facilities: z.array(z.string()).max(3).describe('wifi, parking, pool, kids area, power outlets…'),
    }),
    best_for: z.array(z.enum(tags)).max(3).describe('only tags clearly supported by several reviews'),
    quotes: z.array(z.object({ review_index: z.number().int(), excerpt: z.string() })).max(2),
  });
}

const normalise = (s) => String(s).replace(/\s+/g, ' ').trim();

export function verifyQuotes(quotes, reviews) {
  const out = [];
  for (const q of quotes ?? []) {
    const r = reviews[q.review_index];
    if (!r?.text) continue;
    const excerpt = normalise(q.excerpt).replace(/^["“]|["”]$/g, '');
    if (excerpt.split(' ').length > 25 || excerpt.length < 12) continue;
    if (!normalise(r.text).includes(excerpt)) continue;
    out.push({ text: excerpt, author: r.author_name, author_uri: r.author_uri, rating: r.rating, when: r.relative_time, review_uri: r.google_maps_uri });
  }
  return out;
}

export async function analyzePlace(db, place, { force = false } = {}) {
  const reviews = db.prepare('SELECT * FROM reviews WHERE place_id = ? AND text IS NOT NULL ORDER BY publish_time DESC').all(place.place_id);
  const gsum = db.prepare('SELECT * FROM google_summaries WHERE place_id = ?').get(place.place_id);
  if (!reviews.length && !gsum) return { skipped: 'no reviews' };

  const category = CATEGORY_BY_SLUG[place.category_slug];
  const inputHash = hash({ r: reviews.map((r) => r.review_name + r.text), g: gsum?.text, c: category.slug, m: MODEL });
  const existing = db.prepare('SELECT input_hash FROM insights WHERE place_id = ?').get(place.place_id);
  if (!force && existing?.input_hash === inputHash) return { skipped: 'unchanged' };

  const prompt = [
    `Place: ${place.name} — ${category.singular} in ${place.area_slug}, Bali.`,
    `Allowed best_for tags: ${Object.entries(category.bestFor).map(([k, v]) => `${k} (${v})`).join('; ')}.`,
    gsum ? `\nGoogle's review summary:\n${gsum.text}` : '',
    `\nReviews (index: rating — text):`,
    ...reviews.map((r, i) => `[${i}] ${r.rating}★ — ${normalise(r.text).slice(0, 1500)}`),
  ].join('\n');

  const out = await structured({ system: SYSTEM, prompt, schema: schemaFor(category) });
  const quotes = verifyQuotes(out.quotes, reviews);
  const n = reviews.length;
  const confidence = n >= 5 || gsum ? 'medium' : n >= 3 ? 'low' : 'very-low';

  db.prepare(`INSERT OR REPLACE INTO insights (place_id, summary, loves_json, pros_json, cons_json, highlights_json,
      best_for_json, quotes_json, confidence, source_reviews, input_hash, model, generated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    place.place_id, out.summary, json.str(out.what_people_love), json.str(out.pros), json.str(out.cons),
    json.str(out.highlights), json.str(out.best_for), json.str(quotes), confidence, n, inputHash, MODEL, new Date().toISOString(),
  );
  return { ok: true, quotes: quotes.length };
}

export async function analyzeAll(db, { force = false, concurrency = 3, limit, log = console.log } = {}) {
  let places = db.prepare('SELECT * FROM places WHERE is_demo = 0 AND hidden = 0 AND google_fetched_at IS NOT NULL').all();
  if (limit) places = places.slice(0, limit);
  const stats = { total: places.length, analysed: 0, skipped: 0, failed: 0 };
  await pool(places, concurrency, async (p) => {
    try {
      const r = await analyzePlace(db, p, { force });
      if (r.ok) { stats.analysed++; log(`  ✓ ${p.name}`); } else stats.skipped++;
    } catch (e) {
      stats.failed++;
      log(`  ! ${p.name}: ${e.message}`);
    }
  });
  return stats;
}
