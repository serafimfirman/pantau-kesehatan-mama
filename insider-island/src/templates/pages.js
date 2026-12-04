import { esc, fmtDate } from '../lib/util.js';
import { AREAS, AREA_BY_SLUG } from '../../config/areas.js';
import { CATEGORIES } from '../../config/categories.js';
import { layout, breadcrumbs, faqBlock } from './layout.js';
import { explorer, placeCard, placePath, ratingLine, highlightChips, quote, directionsUrl, mapsUrl, fmtNum } from './components.js';
import { priceLabel, priceSymbol, MIN_REVIEWS, MIN_RATING } from '../rank.js';

const areaPath = (a) => `/bali/${a.slug}/`;
const catPath = (page) => `/bali/${page.area.slug}/${page.category.slug}/`;
const year = () => new Date().getFullYear();

function priceMixText(mix) {
  const entries = Object.entries(mix).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return null;
  const total = entries.reduce((s, [, n]) => s + n, 0);
  return entries.map(([sym, n]) => `${Math.round((n / total) * 100)}% ${sym}`).join(', ');
}

function glance(stats, label) {
  const mix = priceMixText(stats.priceMix);
  return `<dl class="glance">
    <div><dt>${esc(label)} reviewed</dt><dd>${stats.count}</dd></div>
    <div><dt>Median Google rating</dt><dd>${stats.median?.toFixed(1) ?? '–'}★</dd></div>
    <div><dt>Google reviews analysed in total</dt><dd>${fmtNum(stats.totalReviews)}</dd></div>
    ${mix ? `<div><dt>Price mix</dt><dd class="small">${esc(mix)}</dd></div>` : ''}
  </dl>`;
}

/* ------------------------------------------------------------------ Home */
export function homePage(site, model) {
  const areaCards = AREAS.filter((a) => model.byArea[a.slug]?.catPages.length).map((a) => {
    const info = model.byArea[a.slug];
    return `<a class="area-card" href="${areaPath(a)}"><h3>${esc(a.name)}</h3><p>${esc(a.editorial.tagline)}</p><p class="muted small">${info.places.length} places · ${info.catPages.length} guides</p></a>`;
  }).join('');
  const body = `
<section class="hero"><div class="wrap">
  <p class="eyebrow">Bali local discovery</p>
  <h1>Find the best places in Bali, area by area</h1>
  <p class="lead">Coffee shops, restaurants, bars, beach clubs, coworking spaces and things to do — curated from public Google Maps data and visitor reviews, with AI review insights and an interactive map.</p>
  <p><a class="btn" href="/bali/">Open the map</a> <a class="btn btn-ghost" href="/about/methodology/">How we curate</a></p>
</div></section>
<section class="wrap section"><h2>Choose an area</h2><div class="area-grid">${areaCards}</div></section>
<section class="wrap section"><h2>Popular guides</h2><ul class="guide-links">${site.popular.map((p) => `<li><a href="${p.href}">${esc(p.label)}</a></li>`).join('')}</ul></section>`;
  return layout({
    site, path: '/', body,
    title: 'Insider Island — Bali Local Discovery Guide & Map',
    description: 'Discover the best coffee shops, restaurants, bars, beach clubs and coworking spaces in Canggu, Berawa, Seminyak, Ubud, Uluwatu and more — with Google ratings, review insights and a map.',
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Insider Island', url: site.url + '/' }],
  });
}

/* ------------------------------------------------------------------ Bali hub (full map) */
export function hubPage(site, model) {
  const bc = breadcrumbs(site, [{ name: 'Home', path: '/' }, { name: 'Bali', path: '/bali/' }]);
  const areas = AREAS.filter((a) => model.byArea[a.slug]?.catPages.length);
  const body = `<div class="wrap">${bc.html}
  <header class="page-head"><h1>Bali discovery map</h1><p class="lead">Every place we list across ${areas.length} areas of Bali. Filter by area, category and rating, switch between map and list, and tap a pin for details and directions.</p></header>
  ${explorer({ places: model.places, areas, categories: CATEGORIES })}
  <section class="section"><h2>Guides by area</h2><div class="area-grid">${areas.map((a) => `<div class="area-card"><h3><a href="${areaPath(a)}">${esc(a.name)}</a></h3><p class="small">${model.byArea[a.slug].catPages.map((c) => `<a href="${catPath(c)}">${esc(c.category.name)}</a>`).join(' · ')}</p></div>`).join('')}</div></section>
</div>`;
  return layout({
    site, path: '/bali/', body, mapConfig: site.mapConfig,
    title: 'Bali Map: Best Cafés, Restaurants, Bars & Beach Clubs | Insider Island',
    description: `Interactive map of ${model.places.length} curated places across Bali with Google ratings, review counts, pros & cons and directions.`,
    jsonLd: [bc.ld],
  });
}

/* ------------------------------------------------------------------ Area page */
export function areaPage(site, model, areaSlug) {
  const { area, places, catPages, stats } = model.byArea[areaSlug];
  const copy = site.content[area.slug];
  const bc = breadcrumbs(site, [{ name: 'Home', path: '/' }, { name: 'Bali', path: '/bali/' }, { name: area.name, path: areaPath(area) }]);
  const intro = copy?.intro ?? [area.editorial.intro, `${area.editorial.gettingAround} ${area.editorial.bestTime ? `Best time: ${area.editorial.bestTime}` : ''}`];
  const listed = catPages.flatMap((c) => [...c.places, ...c.more]);
  const faqs = [
    { q: `How do I get around ${area.name}?`, a: area.editorial.gettingAround },
    { q: `When is the best time to visit places in ${area.name}?`, a: area.editorial.bestTime },
    ...catPages.slice(0, 3).map((c) => ({ q: `What is the highest-rated ${c.category.singular} in ${area.name}?`, a: `${c.stats.topRated.name} has a ${c.stats.topRated.rating.toFixed(1)}★ Google rating from ${fmtNum(c.stats.topRated.review_count)} reviews (verified ${fmtDate(c.stats.topRated.google_fetched_at)}). See our full ranking of ${c.category.plural} in ${area.name} for picks by occasion.` })),
    ...(copy?.faqs ?? []),
  ];
  const faq = faqBlock(faqs);
  const neighbours = area.neighbors.map((s) => model.byArea[s]).filter((n) => n?.catPages.length);
  const body = `<div class="wrap">${bc.html}
  <header class="page-head"><p class="eyebrow">${esc(area.region)}</p><h1>${esc(copy?.h1 ?? `${area.name}, Bali: where to eat, drink, work and explore`)}</h1>
  <p class="lead">${esc(area.editorial.tagline)}</p></header>
  <div class="intro">${intro.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
  ${glance(stats, 'Places')}
  <section class="section"><h2>Guides for ${esc(area.name)}</h2><div class="cat-grid">
    ${catPages.map((c) => `<div class="cat-card"><h3><a href="${catPath(c)}">Best ${esc(c.category.name)} in ${esc(area.name)}</a></h3>
      <p class="small muted">${esc(area.editorial.categoryNotes[c.category.slug] ?? '')}</p>
      <ol class="mini-top">${c.places.slice(0, 3).map((p) => `<li><a href="${placePath(p)}">${esc(p.name)}</a> <span class="muted small">${p.rating.toFixed(1)}★ · ${fmtNum(p.review_count)}</span></li>`).join('')}</ol>
      <a class="small" href="${catPath(c)}">See all ${c.stats.count} →</a></div>`).join('')}
  </div></section>
  ${explorer({ places: listed, areas: [area], categories: catPages.map((c) => c.category), fixedArea: area.slug, heading: `<h2>Map of ${esc(area.name)}</h2>` })}
  ${copy?.tips?.length ? `<section class="section"><h2>Local tips for ${esc(area.name)}</h2><ul class="tips">${copy.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
  ${faq.html}
  ${neighbours.length ? `<section class="section"><h2>Nearby areas</h2><p>${neighbours.map((n) => `<a class="pill" href="${areaPath(n.area)}">${esc(n.area.name)}</a>`).join(' ')}</p></section>` : ''}
</div>`;
  return layout({
    site, path: areaPath(area), body, mapConfig: site.mapConfig,
    title: copy?.title ?? `${area.name}, Bali Guide: Best Cafés, Restaurants & Bars (${year()})`,
    description: copy?.meta ?? `Where to go in ${area.name}, Bali: ${catPages.map((c) => c.category.name.toLowerCase()).join(', ')} — ${places.length} places with Google ratings, review insights and a map.`,
    jsonLd: [bc.ld, faq.ld, {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${area.name}, Bali`, url: site.url + areaPath(area),
      about: { '@type': 'Place', name: `${area.name}, Bali`, geo: { '@type': 'GeoCoordinates', latitude: area.center.lat, longitude: area.center.lng } },
    }].filter(Boolean),
  });
}

/* ------------------------------------------------------------------ Area × category page */
export function categoryPage(site, model, page) {
  const { area, category, places, more, awards, stats } = page;
  const copy = site.content[page.key];
  const path = catPath(page);
  const bc = breadcrumbs(site, [{ name: 'Home', path: '/' }, { name: 'Bali', path: '/bali/' }, { name: area.name, path: areaPath(area) }, { name: category.name, path }]);
  const h1 = copy?.h1 ?? `Top ${places.length} ${category.name} in ${area.name}, Bali`;
  const intro = copy?.intro ?? [area.editorial.categoryNotes[category.slug], area.editorial.intro].filter(Boolean);
  const mix = priceMixText(stats.priceMix);

  const dataFaqs = [
    { q: `Which ${category.singular} in ${area.name} has the highest Google rating?`, a: `${stats.topRated.name} has the highest rating among the ${category.plural} we list in ${area.name}: ${stats.topRated.rating.toFixed(1)}★ from ${fmtNum(stats.topRated.review_count)} Google reviews (verified ${fmtDate(stats.topRated.google_fetched_at)}). Our overall ranking also weighs review volume and what reviewers say, so it can differ from a pure rating sort.` },
    stats.mostReviewed.place_id !== stats.topRated.place_id ? { q: `What is the most popular ${category.singular} in ${area.name}?`, a: `By number of Google reviews, ${stats.mostReviewed.name} is the most reviewed ${category.singular} in ${area.name}, with ${fmtNum(stats.mostReviewed.review_count)} reviews and a ${stats.mostReviewed.rating.toFixed(1)}★ rating.` } : null,
    mix ? { q: `How expensive are ${category.plural} in ${area.name}?`, a: `Based on Google price levels for the ${stats.count} ${category.plural} we list, the mix is ${mix} ($ = inexpensive, $$$$ = very expensive). Check each listing for its price range where Google provides one.` } : null,
    { q: `How did you choose the best ${category.plural} in ${area.name}?`, a: `We only include places with at least ${MIN_REVIEWS} Google reviews and a ${MIN_RATING.toFixed(1)}★+ rating. The ranking combines a confidence-adjusted Google rating, review volume and information quality, and the "best for" picks come from patterns in visitor reviews analysed by AI. No business pays to be listed.` },
    ...(copy?.faqs ?? []),
  ].filter(Boolean);
  const faq = faqBlock(dataFaqs);

  const otherCats = model.byArea[area.slug].catPages.filter((c) => c.key !== page.key);
  const sameCatElsewhere = model.pages.filter((p) => p.category.slug === category.slug && p.area.slug !== area.slug)
    .sort((a, b) => (area.neighbors.includes(b.area.slug) ? 1 : 0) - (area.neighbors.includes(a.area.slug) ? 1 : 0));

  const body = `<div class="wrap">${bc.html}
  <header class="page-head"><p class="eyebrow">${esc(area.name)} · ${esc(category.name)}</p><h1>${esc(h1)}</h1>
  <p class="lead">Curated from Google Maps data and ${fmtNum(stats.totalReviews)} visitor reviews. Ratings verified ${stats.lastVerified ? `from ${fmtDate(stats.lastVerified)}` : 'recently'}.</p></header>
  <div class="intro">${intro.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
  ${glance(stats, category.name)}
  ${awards.length ? `<section class="section"><h2>Best ${esc(category.plural)} in ${esc(area.name)} by occasion</h2><div class="award-grid">${awards.map((a) => `<a class="award-card" href="#p-${esc(a.place.slug)}"><span class="award-label">${esc(a.label)}</span><strong>${esc(a.place.name)}</strong><span class="muted small">${a.place.rating.toFixed(1)}★ · ${fmtNum(a.place.review_count)} reviews</span></a>`).join('')}</div></section>` : ''}
  ${explorer({ places, areas: [area], categories: [category], fixedArea: area.slug, fixedCategory: category.slug, showRank: true, expanded: true, heading: `<h2>The top ${places.length}: map &amp; list</h2>` })}
  ${more.length ? `<section class="section"><h2>More ${esc(category.plural)} in ${esc(area.name)}</h2><ul class="more-list">${more.map((p) => `<li><a href="${placePath(p)}">${esc(p.name)}</a> <span class="muted small">${p.rating.toFixed(1)}★ · ${fmtNum(p.review_count)} reviews${priceSymbol(p) ? ` · ${priceSymbol(p)}` : ''}</span></li>`).join('')}</ul></section>` : ''}
  ${copy?.tips?.length ? `<section class="section"><h2>Tips for ${esc(category.plural)} in ${esc(area.name)}</h2><ul class="tips">${copy.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
  ${faq.html}
  <section class="section related"><h2>Keep exploring</h2>
    ${otherCats.length ? `<p><span class="muted small">More in ${esc(area.name)}:</span> ${otherCats.map((c) => `<a class="pill" href="${catPath(c)}">${esc(c.category.name)}</a>`).join(' ')}</p>` : ''}
    ${sameCatElsewhere.length ? `<p><span class="muted small">${esc(category.name)} in other areas:</span> ${sameCatElsewhere.slice(0, 6).map((c) => `<a class="pill" href="${catPath(c)}">${esc(c.area.name)}</a>`).join(' ')}</p>` : ''}
    <p><a href="${areaPath(area)}">← ${esc(area.name)} area guide</a> · <a href="/about/methodology/">How we rank places</a></p>
  </section>
  <p class="muted small disclosure">Ratings and review counts come from Google Maps and were last verified on the date shown on each listing. Review insights (what people love, pros, cons, highlights) are AI-generated summaries of the Google reviews available to us — Google provides up to five reviews per place, so insights are indicative rather than exhaustive.</p>
</div>`;
  return layout({
    site, path, body, mapConfig: site.mapConfig,
    title: copy?.title ?? `Best ${category.name} in ${area.name}, Bali (${year()}) — Top ${places.length}`,
    description: copy?.meta ?? `The ${places.length} best ${category.plural} in ${area.name}, Bali, ranked from Google ratings and ${fmtNum(stats.totalReviews)} reviews — with pros & cons, highlights and a map.`,
    jsonLd: [bc.ld, faq.ld, {
      '@context': 'https://schema.org', '@type': 'ItemList', name: h1, url: site.url + path, numberOfItems: places.length,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: places.map((p) => ({ '@type': 'ListItem', position: p.rank, url: site.url + placePath(p), name: p.name })),
    }].filter(Boolean),
  });
}

/* ------------------------------------------------------------------ Place page */
export function placePage(site, model, p) {
  const area = AREA_BY_SLUG[p.area_slug];
  const page = model.pages.find((x) => x.area.slug === p.area_slug && x.category.slug === p.category_slug);
  const category = page.category;
  const path = placePath(p);
  const ins = p.insight;
  const bc = breadcrumbs(site, [{ name: 'Home', path: '/' }, { name: 'Bali', path: '/bali/' }, { name: area.name, path: areaPath(area) }, { name: category.name, path: catPath(page) }, { name: p.name, path }]);
  const nearby = [...page.places, ...page.more].filter((x) => x.place_id !== p.place_id).slice(0, 4);
  const socials = [['Website', p.website], ['Instagram', p.instagram], ['Facebook', p.facebook], ['TikTok', p.tiktok]].filter(([, u]) => u);
  const list = (items, cls) => items?.length ? `<ul class="${cls}">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';

  const body = `<div class="wrap">${bc.html}
  <article class="place">
    <header class="page-head"><p class="eyebrow">${esc(category.name)} in ${esc(area.name)}${p.rank ? ` · #${p.rank} in our ${esc(area.name)} ${esc(category.plural)} guide` : ''}</p>
      <h1>${esc(p.name)}</h1><p class="lead">${ratingLine(p)}</p>
      ${p.awards?.length ? `<p class="awards">${p.awards.map((a) => `<span class="award">🏅 ${esc(a)}</span>`).join('')}</p>` : ''}
      <p class="card-actions"><a class="btn" href="${directionsUrl(p)}" target="_blank" rel="noopener">Get directions ↗</a> <a class="btn btn-ghost" href="${mapsUrl(p)}" target="_blank" rel="noopener">View on Google Maps ↗</a></p>
    </header>
    <div class="place-grid">
      <div>
        ${ins ? `<section class="section"><h2>Review insights</h2>
          <p class="summary">${esc(ins.summary)}</p>
          <div class="proscons">
            ${ins.loves?.length ? `<div><h3>What people love</h3>${list(ins.loves, 'tick')}</div>` : ''}
            <div><h3>Pros</h3>${list(ins.pros, 'plus') || '<p class="muted small">Not enough detail in the reviews.</p>'}</div>
            <div><h3>Cons</h3>${list(ins.cons, 'minus') || '<p class="muted small">No recurring complaints in the reviews we analysed.</p>'}</div>
          </div>
          ${highlightChips(ins.highlights)}
          ${ins.quotes?.length ? `<h3>From Google reviews</h3>${ins.quotes.map(quote).join('')}` : ''}
          <p class="muted small">AI summary of ${ins.sourceReviews} Google review${ins.sourceReviews === 1 ? '' : 's'}${p.google_summary ? ' and Google’s review summary' : ''}, generated ${fmtDate(ins.generatedAt)}. Confidence: ${esc(ins.confidence)}. <a href="/about/methodology/#insights">How this works</a></p>
        </section>` : '<p class="muted">Review insights are not available for this place yet.</p>'}
        ${p.google_summary ? `<section class="section"><h2>Google’s summary</h2><p>${esc(p.google_summary)}</p><p class="muted small">${esc(p.google_summary_disclosure ?? 'Summarized with Gemini')}${p.google_reviews_uri ? ` · <a href="${esc(p.google_reviews_uri)}" target="_blank" rel="noopener">Read all reviews on Google</a>` : ''}</p></section>` : ''}
      </div>
      <aside class="facts">
        <h2>Details</h2>
        <dl>
          <dt>Category</dt><dd>${esc(category.name)}</dd>
          ${p.address ? `<dt>Address</dt><dd>${esc(p.address)}</dd>` : ''}
          <dt>Coordinates</dt><dd><a href="${directionsUrl(p)}" target="_blank" rel="noopener">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</a></dd>
          <dt>Google rating</dt><dd>${p.rating.toFixed(1)} / 5 (${fmtNum(p.review_count)} reviews)</dd>
          <dt>Last verified</dt><dd>${p.google_fetched_at ? fmtDate(p.google_fetched_at) : '–'}</dd>
          ${priceLabel(p) ? `<dt>Price</dt><dd>${esc(priceLabel(p))}</dd>` : ''}
          ${p.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(p.phone.replace(/\s/g, ''))}">${esc(p.phone)}</a></dd>` : ''}
          ${socials.length ? `<dt>Links</dt><dd>${socials.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${l}</a>`).join(' · ')}</dd>` : ''}
        </dl>
        ${p.hours?.length ? `<details class="hours"><summary>Opening hours</summary><ul>${p.hours.map((h) => `<li>${esc(h)}</li>`).join('')}</ul></details>` : ''}
        <div class="ex-map ex-map--single" data-single="${esc(p.place_id)}" role="region" aria-label="Map"></div>
        <p class="map-attrib muted small">Data: Google Maps</p>
        <script type="application/json" class="ex-data">${JSON.stringify([{ id: p.place_id, n: p.name, lat: p.lat, lng: p.lng, r: p.rating, rc: p.review_count, u: path, d: directionsUrl(p), pr: priceSymbol(p) }]).replace(/</g, '\\u003c')}</script>
      </aside>
    </div>
    ${nearby.length ? `<section class="section"><h2>Similar ${esc(category.plural)} in ${esc(area.name)}</h2><div class="card-grid">${nearby.map((x) => placeCard(x)).join('')}</div></section>` : ''}
  </article>
</div>`;

  const ld = {
    '@context': 'https://schema.org', '@type': category.schemaType, name: p.name, url: site.url + path,
    ...(p.address ? { address: { '@type': 'PostalAddress', streetAddress: p.address, addressRegion: 'Bali', addressCountry: 'ID' } } : {}),
    geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng },
    hasMap: mapsUrl(p),
    ...(priceSymbol(p) ? { priceRange: priceSymbol(p) } : {}),
    ...(p.phone ? { telephone: p.phone } : {}),
    ...(socials.length ? { sameAs: socials.map(([, u]) => u) } : {}),
    // aggregateRating intentionally omitted: Google's review-snippet guidelines do not
    // allow marking up ratings collected by another site (here: Google Maps).
  };
  return layout({
    site, path, body, mapConfig: site.mapConfig, ogType: 'place',
    title: `${p.name} — ${area.name}, Bali: Reviews, Pros & Cons`,
    description: `${p.name} in ${area.name}: ${p.rating.toFixed(1)}★ from ${fmtNum(p.review_count)} Google reviews.${ins?.summary ? ' ' + ins.summary : ''}`.slice(0, 158),
    jsonLd: [bc.ld, ld],
  });
}

/* ------------------------------------------------------------------ Methodology */
export function methodologyPage(site) {
  const bc = breadcrumbs(site, [{ name: 'Home', path: '/' }, { name: 'How we curate', path: '/about/methodology/' }]);
  const body = `<div class="wrap prose">${bc.html}
  <h1>How Insider Island curates places</h1>
  <p class="lead">Insider Island is a curated directory built from public data — not a record of personal visits. Here is exactly where the information comes from and how places are ranked.</p>
  <h2>Where the data comes from</h2>
  <p>Business names, addresses, map coordinates, Google ratings, review counts, price levels, opening hours, websites and a sample of recent reviews come from Google Maps through the official Google Places API. Each listing shows the date its rating and review count were last verified. We refresh data weekly and never keep Google data longer than Google’s terms allow — anything we cannot re-verify in time is removed.</p>
  <h2>Who gets listed</h2>
  <p>A place must be operational, have at least ${MIN_REVIEWS} Google reviews and a Google rating of ${MIN_RATING.toFixed(1)} or higher. Each place appears in exactly one area (the nearest area centre) and one category. Editors can remove listings that are misleading or inappropriate.</p>
  <h2>How the ranking works</h2>
  <p>We do not simply sort by star rating. The score combines: a confidence-adjusted (Bayesian) Google rating, so a 4.9★ with a handful of reviews does not outrank a 4.7★ with thousands; review volume as a signal of popularity; information quality (website, hours, price, review insights); and a small penalty when reviewers report many recurring problems. No business can pay to be listed or to rank higher.</p>
  <h2 id="insights">Review insights and “best for” picks</h2>
  <p>“What people love”, pros, cons and popular highlights are generated by an AI model (Claude, by Anthropic) that reads the Google reviews available to us and is instructed to use only what reviewers actually say. Google provides up to five reviews per place through its API, so each insight states how many reviews it is based on and a confidence level. Short review quotes are checked to be word-for-word excerpts and are always credited to the reviewer on Google. “Best for working”, “Best brunch” and similar picks come from patterns in those reviews.</p>
  <h2>Corrections</h2>
  <p>Business owners and readers can request a correction or removal by contacting us. Ratings and reviews themselves are Google’s and can only be changed on Google Maps.</p>
</div>`;
  return layout({ site, path: '/about/methodology/', body, title: 'How we curate places — Insider Island methodology', description: 'Data sources, listing criteria, ranking method and AI review analysis behind Insider Island’s Bali guides.', jsonLd: [bc.ld] });
}

export function notFoundPage(site) {
  return layout({ site, path: '/404.html', noindex: true, title: 'Page not found — Insider Island', description: 'Page not found.', body: `<div class="wrap section"><h1>Page not found</h1><p>Try the <a href="/bali/">Bali map</a> or pick an area from the menu.</p></div>` });
}
