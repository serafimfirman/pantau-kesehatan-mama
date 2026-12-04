// Fictional sample data for previewing the UI without API keys.
// Every name is invented and suffixed "(sample)"; builds made from it are noindex and
// show a banner. Never deploy a demo build publicly.

import { AREAS } from '../config/areas.js';
import { CATEGORIES } from '../config/categories.js';
import { json } from './lib/db.js';
import { slugify } from './lib/util.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const WORDS = ['Aster', 'Kelapa', 'Juniper', 'Lontar', 'Saffron', 'Teratai', 'Driftwood', 'Cempaka', 'Pandan', 'Monsoon', 'Tidal', 'Kenari', 'Bamboo', 'Sawah', 'Salt', 'Frangipani'];
const SUFFIX = {
  'coffee-shops': ['Coffee', 'Roasters', 'Café', 'Espresso Bar'],
  restaurants: ['Kitchen', 'Dining Room', 'Warung', 'Eatery'],
  'bars-nightlife': ['Bar', 'Social', 'Lounge', 'Tavern'],
  'beach-clubs': ['Beach Club', 'Beach House'],
  'coworking-spaces': ['Cowork', 'Work Hub', 'Coworking'],
  'things-to-do': ['Garden', 'Trail', 'Art Space', 'Lookout'],
};
const INSIGHT = {
  'coffee-shops': { loves: ['Smooth flat whites', 'Bright, airy interior', 'Friendly baristas'], pros: ['Plenty of power outlets', 'Good vegetarian brunch options', 'Fast service at the counter'], cons: ['Gets busy around 10–11am', 'Limited parking'], menu: ['Flat white', 'Smashed avocado toast', 'Banana bread'], tags: ['working', 'specialty_coffee', 'brunch', 'ambience', 'budget', 'healthy', 'pastries'] },
  restaurants: { loves: ['Generous portions', 'Warm, attentive staff', 'Relaxed garden seating'], pros: ['Good value for the area', 'Clear vegan labelling', 'Takes reservations'], cons: ['Mosquitoes in the garden at dusk', 'Mains can take a while when full'], menu: ['Nasi goreng', 'Grilled fish', 'Coconut panna cotta'], tags: ['local_food', 'date_night', 'budget', 'groups', 'vegan_friendly', 'family'] },
  'bars-nightlife': { loves: ['Creative cocktails', 'Good playlist', 'Sunset atmosphere'], pros: ['Happy hour deals', 'Friendly bartenders'], cons: ['Loud later in the night', 'Drinks pricey outside happy hour'], menu: ['Espresso martini', 'Arak sour'], tags: ['cocktails', 'live_music', 'chill', 'budget', 'sunset_view', 'dancing'] },
  'beach-clubs': { loves: ['Sunset views over the ocean', 'Infinity pool', 'DJ sets'], pros: ['Day-beds with minimum spend', 'Family-friendly in the daytime'], cons: ['Minimum spend on loungers', 'Crowded at weekends'], menu: ['Seafood platter', 'Frozen margarita'], tags: ['sunset_view', 'families', 'party', 'relaxed', 'value', 'food'] },
  'coworking-spaces': { loves: ['Reliable fast Wi-Fi', 'Friendly community', 'Air-conditioned rooms'], pros: ['Phone booths for calls', 'Flexible day passes'], cons: ['Can get noisy in the open area'], menu: ['Free filter coffee'], tags: ['fast_wifi', 'community', 'calls', 'day_pass', 'quiet'] },
  'things-to-do': { loves: ['Beautiful scenery', 'Peaceful early in the morning', 'Knowledgeable local guides'], pros: ['Easy to combine with other sights', 'Good for photos'], cons: ['Busy with tour groups mid-morning', 'Parking fee at the entrance'], menu: [], tags: ['culture', 'nature', 'families', 'sunset_view', 'free', 'adventure'] },
};
const PRICES = ['PRICE_LEVEL_INEXPENSIVE', 'PRICE_LEVEL_MODERATE', 'PRICE_LEVEL_MODERATE', 'PRICE_LEVEL_EXPENSIVE'];

export function seedDemo(db) {
  db.exec("DELETE FROM insights WHERE place_id LIKE 'demo-%'; DELETE FROM places WHERE is_demo = 1;");
  const now = new Date().toISOString();
  const insP = db.prepare(`INSERT INTO places (place_id, slug, area_slug, category_slug, name, address, lat, lng, rating, review_count,
    price_level, website, google_maps_uri, primary_type, types_json, business_status, hours_json, google_fetched_at, instagram, is_demo)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`);
  const insI = db.prepare(`INSERT INTO insights (place_id, summary, loves_json, pros_json, cons_json, highlights_json, best_for_json,
    quotes_json, confidence, source_reviews, model, generated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
  let n = 0;
  AREAS.forEach((area, ai) => {
    CATEGORIES.forEach((cat, ci) => {
      if (cat.slug === 'beach-clubs' && ['ubud', 'umalas'].includes(area.slug)) return;
      const r = rng(ai * 100 + ci + 7);
      const count = 5 + Math.floor(r() * 8);
      const I = INSIGHT[cat.slug];
      for (let k = 0; k < count; k++) {
        const name = `${WORDS[(k * 5 + ai * 3 + ci) % WORDS.length]} ${SUFFIX[cat.slug][k % SUFFIX[cat.slug].length]} (sample)`;
        const id = `demo-${area.slug}-${cat.slug}-${k}`;
        const ang = r() * Math.PI * 2, dist = Math.sqrt(r()) * area.radiusKm * 0.8;
        const lat = area.center.lat + (dist / 111) * Math.cos(ang);
        const lng = area.center.lng + (dist / (111 * Math.cos((area.center.lat * Math.PI) / 180))) * Math.sin(ang);
        const rating = Math.round((4.1 + r() * 0.85) * 10) / 10;
        const reviews = Math.round(Math.exp(3.5 + r() * 4.2));
        const pick = (arr, m) => arr.filter((_, i) => (i + k) % 3 !== 0).slice(0, m);
        insP.run(id, slugify(`${name}-${area.slug}`), area.slug, cat.slug, name, `Jl. Contoh No. ${k + 1}, ${area.name}, Bali (sample address)`,
          lat, lng, rating, reviews, cat.slug === 'things-to-do' && k % 2 ? 'PRICE_LEVEL_FREE' : PRICES[Math.floor(r() * PRICES.length)],
          null, null, null, json.str([]), 'OPERATIONAL', json.str(['Monday: 7:00 AM – 10:00 PM', 'Tuesday: 7:00 AM – 10:00 PM', 'Wednesday: 7:00 AM – 10:00 PM', 'Thursday: 7:00 AM – 10:00 PM', 'Friday: 7:00 AM – 11:00 PM', 'Saturday: 7:00 AM – 11:00 PM', 'Sunday: 8:00 AM – 9:00 PM']), now, null);
        const tags = [I.tags[k % I.tags.length], I.tags[(k + 3) % I.tags.length]];
        insI.run(id,
          `Sample insight: reviewers describe this ${cat.singular} as ${['laid-back and welcoming', 'stylish and busy', 'great value', 'calm and spacious'][k % 4]}. This text is placeholder content for layout testing.`,
          json.str(pick(I.loves, 3)), json.str(pick(I.pros, 3)), json.str(k % 4 === 0 ? [] : pick(I.cons, 2)),
          json.str({ menu: pick(I.menu, 3), atmosphere: ['Relaxed'], service: ['Friendly'], facilities: k % 2 ? ['Wi-Fi', 'Parking'] : [] }),
          json.str(tags), json.str([{ text: 'This is a placeholder quote used to preview the layout.', author: 'Sample Reviewer', rating: 5, when: 'a month ago' }]),
          'medium', 5, 'demo', now);
        n++;
      }
    });
  });
  return { places: n };
}
