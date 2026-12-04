// Ingestion, refresh and purge of Google Places data.
//
//   ingest  – discover places per area × category (Text Search), then fetch details.
//   refresh – re-fetch details for places whose Google data is older than N days.
//   purge   – enforce the cache window: delete stale reviews/summaries and blank out
//             Google content that could not be refreshed in time (Place ID is kept).

import { AREAS, AREA_BY_SLUG } from '../config/areas.js';
import { CATEGORIES, CATEGORY_BY_SLUG } from '../config/categories.js';
import { searchText, getDetails, formatPriceRange, haversineKm } from './lib/places.js';
import { json } from './lib/db.js';
import { slugify, pool } from './lib/util.js';

export const CACHE_DAYS = Number(process.env.PLACES_CACHE_DAYS || 30);
const REFRESH_AFTER_DAYS = Number(process.env.PLACES_REFRESH_AFTER_DAYS || 7);

/** Nearest area whose circle (with a small tolerance) contains the point. */
export function assignArea(loc) {
  let best = null;
  for (const a of AREAS) {
    const d = haversineKm(loc, a.center);
    if (d <= a.radiusKm * 1.15 && (!best || d < best.d)) best = { slug: a.slug, d };
  }
  return best?.slug ?? null;
}

function acceptForCategory(place, cat) {
  if (place.businessStatus && place.businessStatus !== 'OPERATIONAL') return false;
  const types = place.types ?? [];
  if (cat.acceptTypes && !types.some((t) => cat.acceptTypes.includes(t))) return false;
  if (cat.nameMustMatch && !cat.nameMustMatch.test(place.displayName?.text ?? '') && !types.includes('night_club')) return false;
  return true;
}

function uniqueSlug(db, base, placeId) {
  let slug = base;
  for (let n = 2; ; n++) {
    const row = db.prepare('SELECT place_id FROM places WHERE slug = ?').get(slug);
    if (!row || row.place_id === placeId) return slug;
    slug = `${base}-${n}`;
  }
}

/** Write Place Details into the DB (upsert). Editorial fields are never overwritten. */
export function saveDetails(db, d, { areaSlug, categorySlug }) {
  const now = new Date().toISOString();
  const name = d.displayName?.text ?? null;
  const existing = db.prepare('SELECT slug, area_slug, category_slug FROM places WHERE place_id = ?').get(d.id);
  const slug = existing?.slug ?? uniqueSlug(db, slugify(`${name}-${AREA_BY_SLUG[areaSlug]?.name ?? areaSlug}`), d.id);

  db.prepare(`
    INSERT INTO places (place_id, slug, area_slug, category_slug, name, address, lat, lng, rating, review_count,
      price_level, price_range, website, phone, google_maps_uri, primary_type, types_json, business_status,
      hours_json, google_fetched_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(place_id) DO UPDATE SET
      name=excluded.name, address=excluded.address, lat=excluded.lat, lng=excluded.lng,
      rating=excluded.rating, review_count=excluded.review_count, price_level=excluded.price_level,
      price_range=excluded.price_range, website=excluded.website, phone=excluded.phone,
      google_maps_uri=excluded.google_maps_uri, primary_type=excluded.primary_type,
      types_json=excluded.types_json, business_status=excluded.business_status,
      hours_json=excluded.hours_json, google_fetched_at=excluded.google_fetched_at
  `).run(
    d.id, slug, existing?.area_slug ?? areaSlug, existing?.category_slug ?? categorySlug, name,
    d.formattedAddress ?? null, d.location?.latitude ?? null, d.location?.longitude ?? null,
    d.rating ?? null, d.userRatingCount ?? 0, d.priceLevel ?? null, formatPriceRange(d.priceRange),
    d.websiteUri ?? null, d.nationalPhoneNumber ?? null, d.googleMapsUri ?? null, d.primaryType ?? null,
    json.str(d.types ?? []), d.businessStatus ?? null, json.str(d.regularOpeningHours?.weekdayDescriptions ?? null), now,
  );

  // Replace the review snapshot with the latest one Google returned.
  db.prepare('DELETE FROM reviews WHERE place_id = ?').run(d.id);
  const ins = db.prepare(`INSERT OR REPLACE INTO reviews (place_id, review_name, rating, text, language, author_name,
    author_uri, author_photo, publish_time, relative_time, google_maps_uri, fetched_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const r of d.reviews ?? []) {
    ins.run(d.id, r.name, r.rating ?? null, r.text?.text ?? r.originalText?.text ?? null, r.text?.languageCode ?? null,
      r.authorAttribution?.displayName ?? null, r.authorAttribution?.uri ?? null, r.authorAttribution?.photoUri ?? null,
      r.publishTime ?? null, r.relativePublishTimeDescription ?? null, r.googleMapsUri ?? null, now);
  }

  if (d.reviewSummary?.text?.text) {
    db.prepare(`INSERT OR REPLACE INTO google_summaries (place_id, text, disclosure, reviews_uri, fetched_at) VALUES (?,?,?,?,?)`)
      .run(d.id, d.reviewSummary.text.text, d.reviewSummary.disclosureText?.text ?? null, d.reviewSummary.reviewsUri ?? null, now);
  }
}

export async function ingest(db, { areas, categories, maxPerPage = 3, concurrency = 4, log = console.log } = {}) {
  const areaList = areas?.length ? areas.map((s) => AREA_BY_SLUG[s]).filter(Boolean) : AREAS;
  const catList = categories?.length ? categories.map((s) => CATEGORY_BY_SLUG[s]).filter(Boolean) : CATEGORIES;
  const withReviewSummary = process.env.PLACES_USE_REVIEW_SUMMARY === '1';
  const stats = { searched: 0, candidates: 0, saved: 0, skipped: 0 };

  for (const area of areaList) {
    for (const cat of catList) {
      const found = new Map();
      for (const q of cat.queries) {
        const results = await searchText({
          textQuery: `${q.text} in ${area.name}, Bali`,
          includedType: q.includedType,
          center: area.center,
          radiusM: area.radiusKm * 1000,
          maxPages: maxPerPage,
        });
        stats.searched++;
        for (const p of results) if (acceptForCategory(p, cat)) found.set(p.id, p);
      }
      // Keep only places that belong to this area (nearest-centre rule).
      const mine = [...found.values()].filter((p) => p.location && assignArea({ lat: p.location.latitude, lng: p.location.longitude }) === area.slug);
      stats.candidates += mine.length;
      log(`• ${area.name} / ${cat.name}: ${mine.length} candidates`);

      await pool(mine, concurrency, async (p) => {
        const known = db.prepare('SELECT google_fetched_at FROM places WHERE place_id = ?').get(p.id);
        if (known?.google_fetched_at && (Date.now() - Date.parse(known.google_fetched_at)) / 86400000 < REFRESH_AFTER_DAYS) {
          stats.skipped++;
          return;
        }
        try {
          const d = await getDetails(p.id, { withReviewSummary });
          saveDetails(db, d, { areaSlug: area.slug, categorySlug: cat.slug });
          stats.saved++;
        } catch (e) {
          log(`  ! details failed for ${p.id}: ${e.message}`);
        }
      });
    }
  }
  return stats;
}

export async function refresh(db, { olderThanDays = REFRESH_AFTER_DAYS, concurrency = 4, log = console.log } = {}) {
  const cutoff = new Date(Date.now() - olderThanDays * 86400000).toISOString();
  const rows = db.prepare(`SELECT place_id, area_slug, category_slug FROM places
    WHERE is_demo = 0 AND (google_fetched_at IS NULL OR google_fetched_at < ?)`).all(cutoff);
  const withReviewSummary = process.env.PLACES_USE_REVIEW_SUMMARY === '1';
  const stats = { due: rows.length, refreshed: 0, closed: 0, failed: 0 };
  log(`Refreshing ${rows.length} places older than ${olderThanDays} days…`);
  await pool(rows, concurrency, async (r) => {
    try {
      const d = await getDetails(r.place_id, { withReviewSummary });
      saveDetails(db, d, { areaSlug: r.area_slug, categorySlug: r.category_slug });
      if (d.businessStatus && d.businessStatus !== 'OPERATIONAL') stats.closed++;
      stats.refreshed++;
    } catch (e) {
      stats.failed++;
      log(`  ! refresh failed for ${r.place_id}: ${e.message}`);
    }
  });
  return stats;
}

/** Enforce the Places cache window. Run after every refresh and before every build. */
export function purge(db, { maxAgeDays = CACHE_DAYS } = {}) {
  const cutoff = new Date(Date.now() - maxAgeDays * 86400000).toISOString();
  const r1 = db.prepare('DELETE FROM reviews WHERE fetched_at < ?').run(cutoff);
  const r2 = db.prepare('DELETE FROM google_summaries WHERE fetched_at < ?').run(cutoff);
  // Insights derived from expired reviews are removed as well.
  const r3 = db.prepare(`DELETE FROM insights WHERE place_id IN (
    SELECT place_id FROM places WHERE is_demo = 0 AND (google_fetched_at IS NULL OR google_fetched_at < ?))`).run(cutoff);
  const r4 = db.prepare(`UPDATE places SET name = NULL, address = NULL, lat = NULL, lng = NULL, rating = NULL,
      review_count = NULL, price_level = NULL, price_range = NULL, website = NULL, phone = NULL,
      google_maps_uri = NULL, hours_json = NULL, types_json = NULL, google_fetched_at = NULL
    WHERE is_demo = 0 AND google_fetched_at IS NOT NULL AND google_fetched_at < ?`).run(cutoff);
  return { reviewsDeleted: r1.changes, summariesDeleted: r2.changes, insightsDeleted: r3.changes, placesBlanked: r4.changes };
}
