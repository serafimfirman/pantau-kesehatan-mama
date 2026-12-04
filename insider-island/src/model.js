// Builds the site model: which landing pages exist and what each one lists.
// A page is only generated when it has enough qualifying places (MIN_LISTINGS_FOR_PAGE),
// which keeps thin, near-empty "doorway" pages out of the index.

import { AREAS } from '../config/areas.js';
import { CATEGORIES } from '../config/categories.js';
import { loadPlaces, isEligible, scorePlaces, assignAwards, pageStats, MIN_LISTINGS_FOR_PAGE, TOP_N } from './rank.js';

export function buildModel(db) {
  let all = loadPlaces(db).filter(isEligible);
  // Sample data is only ever used on its own; once real places exist it is ignored.
  if (all.some((p) => !p.is_demo)) all = all.filter((p) => !p.is_demo);
  const demo = all.length > 0 && all.every((p) => p.is_demo);
  const pages = [];
  const byArea = {};

  for (const area of AREAS) {
    const areaPlaces = all.filter((p) => p.area_slug === area.slug);
    const catPages = [];
    for (const category of CATEGORIES) {
      const list = scorePlaces(areaPlaces.filter((p) => p.category_slug === category.slug));
      if (list.length < MIN_LISTINGS_FOR_PAGE) continue;
      const top = list.slice(0, TOP_N);
      top.forEach((p, i) => { p.rank = i + 1; p.awards = []; });
      const awards = assignAwards(top, category.slug);
      const page = { key: `${area.slug}/${category.slug}`, area, category, places: top, more: list.slice(TOP_N), awards, stats: pageStats(list) };
      catPages.push(page);
      pages.push(page);
    }
    byArea[area.slug] = { area, places: areaPlaces, catPages, stats: pageStats(areaPlaces) };
  }

  const listed = new Set(pages.flatMap((p) => [...p.places, ...p.more].map((x) => x.place_id)));
  const places = all.filter((p) => listed.has(p.place_id));
  return { pages, byArea, places, demo };
}
