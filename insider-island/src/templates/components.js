import { esc, fmtDate } from '../lib/util.js';
import { priceLabel, priceSymbol } from '../rank.js';
import { AREA_BY_SLUG } from '../../config/areas.js';
import { CATEGORY_BY_SLUG } from '../../config/categories.js';

export const placePath = (p) => `/bali/places/${p.slug}/`;
export const fmtNum = (n) => Number(n ?? 0).toLocaleString('en-US');

export const directionsUrl = (p) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}${p.is_demo ? '' : `&destination_place_id=${encodeURIComponent(p.place_id)}`}`;

export const mapsUrl = (p) =>
  p.google_maps_uri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}${p.is_demo ? '' : `&query_place_id=${encodeURIComponent(p.place_id)}`}`;

export function stars(rating) {
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
  return `<span class="stars" style="--pct:${pct.toFixed(0)}%" aria-hidden="true">★★★★★</span>`;
}

export function ratingLine(p, { verified = true } = {}) {
  return `<span class="rating"><strong>${p.rating?.toFixed(1)}</strong>${stars(p.rating)}<span class="muted">(${fmtNum(p.review_count)} Google reviews)</span></span>${verified && p.google_fetched_at ? `<span class="verified" title="Rating and review count last checked against Google Maps">Verified ${fmtDate(p.google_fetched_at)}</span>` : ''}`;
}

const list = (items, cls) => items?.length ? `<ul class="${cls}">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';

/** Card used in every explorer list. Data attributes drive client-side filtering & map pins. */
export function placeCard(p, { showRank = false, expanded = false } = {}) {
  const ins = p.insight;
  const cat = CATEGORY_BY_SLUG[p.category_slug];
  const area = AREA_BY_SLUG[p.area_slug];
  const price = priceLabel(p);
  return `<article class="card${expanded ? ' card--full' : ''}" id="p-${esc(p.slug)}" data-id="${esc(p.place_id)}" data-area="${p.area_slug}" data-cat="${p.category_slug}" data-rating="${p.rating}" data-reviews="${p.review_count}" data-score="${p.score ?? 0}" data-rank="${p.rank ?? 999}">
  <div class="card-head">
    ${showRank && p.rank ? `<span class="rank" aria-label="Rank ${p.rank}">${p.rank}</span>` : ''}
    <div class="card-title">
      <h3><a href="${placePath(p)}">${esc(p.name)}</a></h3>
      <p class="meta">${esc(cat.name)} · ${esc(area.name)}${price ? ` · <span class="price">${esc(price)}</span>` : ''}</p>
    </div>
  </div>
  <p class="card-rating">${ratingLine(p)}</p>
  ${p.awards?.length ? `<p class="awards">${p.awards.map((a) => `<span class="award">🏅 ${esc(a)}</span>`).join('')}</p>` : ''}
  ${ins?.summary ? `<p class="summary">${esc(ins.summary)}</p>` : ''}
  ${expanded && ins ? `<div class="proscons">
      ${ins.loves?.length ? `<div><h4>What people love</h4>${list(ins.loves, 'tick')}</div>` : ''}
      ${ins.pros?.length ? `<div><h4>Pros</h4>${list(ins.pros, 'plus')}</div>` : ''}
      ${`<div><h4>Cons</h4>${ins.cons?.length ? list(ins.cons, 'minus') : '<p class="muted small">No recurring complaints in the reviews we analysed.</p>'}</div>`}
    </div>
    ${highlightChips(ins.highlights)}
    ${ins.quotes?.[0] ? quote(ins.quotes[0]) : ''}` : ''}
  <p class="card-actions">
    <a class="btn btn-sm" href="${placePath(p)}">Details &amp; reviews</a>
    <a class="btn btn-sm btn-ghost" href="${directionsUrl(p)}" target="_blank" rel="noopener">Directions ↗</a>
    <button class="btn btn-sm btn-ghost show-on-map" type="button" data-id="${esc(p.place_id)}">Show on map</button>
  </p>
</article>`;
}

export function highlightChips(h) {
  if (!h) return '';
  const groups = [['menu', 'Popular picks'], ['atmosphere', 'Atmosphere'], ['service', 'Service'], ['facilities', 'Facilities']]
    .filter(([k]) => h[k]?.length);
  if (!groups.length) return '';
  return `<div class="highlights"><h4>Popular highlights</h4>${groups.map(([k, label]) => `<p><span class="hl-label">${label}</span>${h[k].map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</p>`).join('')}</div>`;
}

export function quote(q) {
  return `<blockquote class="quote"><p>“${esc(q.text)}”</p><footer>— ${q.author_uri ? `<a href="${esc(q.author_uri)}" target="_blank" rel="noopener nofollow">${esc(q.author)}</a>` : esc(q.author)}${q.rating ? `, ${q.rating}★` : ''}${q.when ? `, ${esc(q.when)}` : ''} · Google review</footer></blockquote>`;
}

/**
 * Explorer = filters + list + map. Cards are server-rendered (indexable); the client
 * script only filters/sorts them and draws map pins from the embedded JSON.
 */
export function explorer({ id = 'explorer', places, areas, categories, fixedArea = null, fixedCategory = null, showRank = false, expanded = false, heading = '' }) {
  const data = places.map((p) => ({
    id: p.place_id, n: p.name, a: p.area_slug, c: p.category_slug, r: p.rating, rc: p.review_count,
    lat: p.lat, lng: p.lng, pr: priceSymbol(p), u: placePath(p), d: directionsUrl(p), rank: p.rank ?? null,
    s: p.insight?.summary ? p.insight.summary.split('. ')[0].replace(/\.$/, '') + '.' : null,
  }));
  const areaOpts = areas.map((a) => `<option value="${a.slug}"${fixedArea === a.slug ? ' selected' : ''}>${esc(a.name)}</option>`).join('');
  const catChips = categories.map((c) => `<button type="button" class="chip-btn${fixedCategory === c.slug ? ' is-on' : ''}" data-cat="${c.slug}" aria-pressed="${fixedCategory === c.slug}">${esc(c.name)}</button>`).join('');
  return `<section class="explorer" id="${id}" data-view="split" aria-label="Interactive map and list">
  ${heading}
  <div class="ex-controls">
    <label class="ex-field"><span>Area</span><select class="ex-area"><option value="">All areas</option>${areaOpts}</select></label>
    <label class="ex-field"><span>Min. rating</span><select class="ex-min"><option value="0">Any</option><option value="4.3">4.3+</option><option value="4.5">4.5+</option><option value="4.7">4.7+</option></select></label>
    <label class="ex-field"><span>Sort</span><select class="ex-sort">${showRank ? '<option value="rank">Our ranking</option>' : ''}<option value="score">Recommended</option><option value="rating">Highest rated</option><option value="reviews">Most reviewed</option></select></label>
    <div class="ex-view" role="group" aria-label="View">
      <button type="button" data-view="list">List</button>
      <button type="button" data-view="map">Map</button>
      <button type="button" data-view="split" class="only-desktop">Split</button>
    </div>
    <div class="ex-cats" role="group" aria-label="Category"><button type="button" class="chip-btn${fixedCategory ? '' : ' is-on'}" data-cat="" aria-pressed="${!fixedCategory}">All</button>${catChips}</div>
  </div>
  <p class="ex-count muted" aria-live="polite"></p>
  <div class="ex-body">
    <div class="ex-list">${places.map((p) => placeCard(p, { showRank, expanded })).join('\n')}<p class="ex-empty muted" hidden>No places match these filters. Try another area or a lower minimum rating.</p></div>
    <div class="ex-map-wrap"><div class="ex-map" role="region" aria-label="Map"></div><p class="map-attrib muted small">Ratings &amp; reviews: Google Maps</p></div>
  </div>
  <script type="application/json" class="ex-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
</section>`;
}
