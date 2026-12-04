// AI-assisted SEO copy for each landing page.
//
// The model is given only facts we own or verified: the area's hand-written editorial
// notes, the page's computed stats, and the listed places' names, awards and insight
// summaries. Output is stored with `approved = 0`; editors review it (set approved = 1)
// and can regenerate at any time. Until copy exists the build falls back to the
// editorial text, so pages never ship empty or duplicated.

import { z } from 'zod';
import { structured, MODEL } from './lib/claude.js';
import { json } from './lib/db.js';
import { hash, pool } from './lib/util.js';
import { buildModel } from './model.js';
import { priceSymbol } from './rank.js';

const SYSTEM = `You write SEO landing-page copy for Insider Island, a Bali local-discovery guide.
Audience: travellers and digital nomads searching Google for things like "best coffee shops in Berawa".
Rules:
- Use only the facts provided. Never invent businesses, prices, distances, opening hours or history.
- Make the copy specific to THIS area and category: mention its character, the patterns in the data (price mix, common highlights, award winners) and practical tips.
- Natural, helpful tone in British English; no keyword stuffing, no clichés like "hidden gem" or "paradise", no superlatives that the data does not support.
- Refer to ratings as "Google rating" and make clear the lists are curated from public Google data and reviews.`;

const SCHEMA = z.object({
  title: z.string().describe('SEO <title>, max 60 characters, includes the main keyword, e.g. "Best Coffee Shops in Berawa, Bali"'),
  meta_description: z.string().describe('max 155 characters, specific and enticing'),
  h1: z.string(),
  intro: z.array(z.string()).min(2).max(3).describe('paragraphs, 45–80 words each'),
  tips: z.array(z.string()).min(3).max(4).describe('practical local tips, one sentence each'),
  faqs: z.array(z.object({ q: z.string(), a: z.string().describe('40–70 words') })).min(3).max(5),
});

function factsFor(page, kind) {
  const { area } = page;
  const s = page.stats;
  const base = {
    area: area.name,
    region: area.region,
    editorial: area.editorial,
    neighbours: area.neighbors,
    stats: { listings: s.count, medianGoogleRating: s.median, totalGoogleReviews: s.totalReviews, priceMix: s.priceMix, commonThemes: s.commonThemes },
  };
  if (kind === 'area') {
    return { ...base, categoriesWithPages: page.catPages.map((c) => ({ category: c.category.name, count: c.stats.count, top3: c.places.slice(0, 3).map((p) => p.name) })) };
  }
  return {
    ...base,
    category: page.category.name,
    categoryNote: area.editorial.categoryNotes[page.category.slug],
    awards: page.awards.map((a) => ({ award: a.label, place: a.place.name })),
    places: page.places.map((p) => ({ rank: p.rank, name: p.name, rating: p.rating, reviews: p.review_count, price: priceSymbol(p), summary: p.insight?.summary, loves: p.insight?.loves })),
  };
}

async function generate(db, key, facts, { force }) {
  const inputHash = hash({ facts, m: MODEL });
  const existing = db.prepare('SELECT input_hash, approved FROM page_content WHERE page_key = ?').get(key);
  if (!force && existing && (existing.approved || existing.input_hash === inputHash)) return 'skipped';
  const out = await structured({ system: SYSTEM, prompt: `Write the landing page copy for "${key}".\n\nFacts (JSON):\n${JSON.stringify(facts, null, 1)}`, schema: SCHEMA });
  db.prepare(`INSERT OR REPLACE INTO page_content (page_key, title, meta, h1, intro_json, tips_json, faqs_json, input_hash, model, approved, generated_at)
    VALUES (?,?,?,?,?,?,?,?,?,0,?)`).run(key, out.title, out.meta_description, out.h1, json.str(out.intro), json.str(out.tips), json.str(out.faqs), inputHash, MODEL, new Date().toISOString());
  return 'generated';
}

export async function generateContent(db, { force = false, concurrency = 2, log = console.log } = {}) {
  const model = buildModel(db);
  if (model.demo) { log('Demo data only — skipping AI content generation.'); return { skipped: true }; }
  const jobs = [
    ...model.pages.map((p) => ({ key: p.key, facts: factsFor(p, 'category') })),
    ...Object.values(model.byArea).filter((a) => a.catPages.length).map((a) => ({ key: a.area.slug, facts: factsFor(a, 'area') })),
  ];
  const stats = { total: jobs.length, generated: 0, skipped: 0, failed: 0 };
  await pool(jobs, concurrency, async (j) => {
    try {
      const r = await generate(db, j.key, j.facts, { force });
      stats[r]++;
      if (r === 'generated') log(`  ✓ ${j.key}`);
    } catch (e) {
      stats.failed++;
      log(`  ! ${j.key}: ${e.message}`);
    }
  });
  return stats;
}
