// Ranking and curation.
//
// The score deliberately does not sort by star rating alone:
//   • Bayesian rating — a 4.9★ with 12 reviews should not beat a 4.7★ with 2,000.
//   • Popularity     — log-scaled review volume relative to the page's busiest place.
//   • Information    — places with website/socials/hours/price/insights are more useful.
//   • Review-pattern — a small penalty when the AI found many recurring complaints.
// Awards ("Best for working", "Best brunch"...) are assigned from AI `best_for` tags so
// each list highlights different strengths, and each award goes to a different place.

import { CATEGORY_BY_SLUG } from '../config/categories.js';
import { json } from './lib/db.js';

export const MIN_REVIEWS = Number(process.env.MIN_REVIEWS || 25);
export const MIN_RATING = Number(process.env.MIN_RATING || 4.0);
export const MIN_LISTINGS_FOR_PAGE = Number(process.env.MIN_LISTINGS_FOR_PAGE || 4);
export const TOP_N = 10;

const PRIOR_MEAN = 4.4;   // typical rating of a decent Bali venue
const PRIOR_WEIGHT = 80;  // "virtual reviews" pulling small samples toward the mean

export function bayesian(rating, count) {
  return (PRIOR_WEIGHT * PRIOR_MEAN + rating * count) / (PRIOR_WEIGHT + count);
}

export function completeness(p) {
  const checks = [p.website || p.instagram, p.hours, p.price_level || p.price_range, p.address, p.insight?.summary];
  return checks.filter(Boolean).length / checks.length;
}

export function scorePlaces(places) {
  const maxCount = Math.max(1, ...places.map((p) => p.review_count ?? 0));
  for (const p of places) {
    const b = bayesian(p.rating ?? 0, p.review_count ?? 0);               // ~4.0–4.9
    const ratingPart = Math.max(0, Math.min(1, (b - 4.0) / 0.9));
    const popularity = Math.log10(1 + (p.review_count ?? 0)) / Math.log10(1 + maxCount);
    const info = completeness(p);
    const cons = p.insight?.cons?.length ?? 0;
    p.score = Math.round((0.65 * ratingPart + 0.25 * popularity + 0.10 * info - 0.02 * Math.max(0, cons - 2)) * 1000) / 10;
  }
  return places.sort((a, b) => b.score - a.score);
}

export function isEligible(p) {
  return !p.hidden && p.name && p.lat != null && p.business_status !== 'CLOSED_PERMANENTLY'
    && (p.review_count ?? 0) >= MIN_REVIEWS && (p.rating ?? 0) >= MIN_RATING;
}

export function assignAwards(places, categorySlug) {
  const category = CATEGORY_BY_SLUG[categorySlug];
  const used = new Set();
  const awards = [];
  for (const [tag, label] of Object.entries(category.bestFor)) {
    const winner = places.find((p) => !used.has(p.place_id) && p.insight?.best_for?.includes(tag));
    if (winner) {
      used.add(winner.place_id);
      winner.awards = [...(winner.awards ?? []), label];
      awards.push({ tag, label, place: winner });
    }
  }
  return awards;
}

/** Hydrate places with insights and parsed JSON, ready for templates. */
export function loadPlaces(db) {
  const rows = db.prepare(`SELECT p.*, i.summary, i.loves_json, i.pros_json, i.cons_json, i.highlights_json,
      i.best_for_json, i.quotes_json, i.confidence, i.source_reviews, i.generated_at AS insight_at,
      g.text AS google_summary, g.disclosure AS google_summary_disclosure, g.reviews_uri AS google_reviews_uri
    FROM places p LEFT JOIN insights i USING (place_id) LEFT JOIN google_summaries g USING (place_id)`).all();
  return rows.map((r) => ({
    ...r,
    types: json.parse(r.types_json, []),
    hours: json.parse(r.hours_json, null),
    insight: r.summary || r.loves_json ? {
      summary: r.summary,
      loves: json.parse(r.loves_json, []),
      pros: json.parse(r.pros_json, []),
      cons: json.parse(r.cons_json, []),
      highlights: json.parse(r.highlights_json, {}),
      best_for: json.parse(r.best_for_json, []),
      quotes: json.parse(r.quotes_json, []),
      confidence: r.confidence,
      sourceReviews: r.source_reviews,
      generatedAt: r.insight_at,
    } : null,
  }));
}

const PRICE_LABEL = {
  PRICE_LEVEL_FREE: 'Free',
  PRICE_LEVEL_INEXPENSIVE: '$',
  PRICE_LEVEL_MODERATE: '$$',
  PRICE_LEVEL_EXPENSIVE: '$$$',
  PRICE_LEVEL_VERY_EXPENSIVE: '$$$$',
};
export const priceLabel = (p) => p.price_range || PRICE_LABEL[p.price_level] || null;
export const priceSymbol = (p) => PRICE_LABEL[p.price_level] || null;

/** Data-driven facts for a page — unique per area/category by construction. */
export function pageStats(places) {
  const ratings = places.map((p) => p.rating).sort((a, b) => a - b);
  const median = ratings.length ? ratings[Math.floor(ratings.length / 2)] : null;
  const totalReviews = places.reduce((s, p) => s + (p.review_count ?? 0), 0);
  const priceMix = {};
  for (const p of places) { const s = priceSymbol(p); if (s) priceMix[s] = (priceMix[s] ?? 0) + 1; }
  const themeCount = {};
  for (const p of places) for (const h of [...(p.insight?.highlights?.menu ?? []), ...(p.insight?.loves ?? [])]) {
    const k = h.toLowerCase();
    themeCount[k] = (themeCount[k] ?? 0) + 1;
  }
  const commonThemes = Object.entries(themeCount).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);
  const topRated = [...places].sort((a, b) => b.rating - a.rating || b.review_count - a.review_count)[0];
  const mostReviewed = [...places].sort((a, b) => b.review_count - a.review_count)[0];
  const lastVerified = places.map((p) => p.google_fetched_at).filter(Boolean).sort()[0];
  return { count: places.length, median, totalReviews, priceMix, commonThemes, topRated, mostReviewed, lastVerified };
}
