// Static site generator: DB → dist/ (HTML pages, sitemap.xml, robots.txt, assets).

import { mkdirSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AREAS } from '../config/areas.js';
import { buildModel } from './model.js';
import { json } from './lib/db.js';
import { homePage, hubPage, areaPage, categoryPage, placePage, methodologyPage, notFoundPage } from './templates/pages.js';
import { placePath } from './templates/components.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadContent(db) {
  const out = {};
  for (const r of db.prepare('SELECT * FROM page_content').all()) {
    out[r.page_key] = { title: r.title, meta: r.meta, h1: r.h1, intro: json.parse(r.intro_json, []), tips: json.parse(r.tips_json, []), faqs: json.parse(r.faqs_json, []), approved: !!r.approved };
  }
  return out;
}

export function build(db, { outDir = join(ROOT, 'dist'), siteUrl = process.env.SITE_URL || 'https://insiderisland.com', requireApproved = process.env.REQUIRE_APPROVED_CONTENT === '1', log = console.log } = {}) {
  const model = buildModel(db);
  if (!model.pages.length) throw new Error('No landing page has enough qualifying places. Run `npm run ingest` (or `npm run demo`) first.');

  const mapsKey = process.env.GOOGLE_MAPS_BROWSER_KEY;
  if (!model.demo && !mapsKey) {
    // Google Maps Platform terms do not allow Places content on a non-Google map.
    throw new Error('GOOGLE_MAPS_BROWSER_KEY is required for real Google Places data (it must be shown on a Google map).');
  }

  let content = loadContent(db);
  if (requireApproved) content = Object.fromEntries(Object.entries(content).filter(([, c]) => c.approved));

  const popular = model.pages
    .map((p) => ({ href: `/bali/${p.area.slug}/${p.category.slug}/`, label: `Best ${p.category.name} in ${p.area.name}`, weight: p.stats.totalReviews }))
    .sort((a, b) => b.weight - a.weight).slice(0, 8);

  const site = {
    url: siteUrl.replace(/\/$/, ''),
    demo: model.demo,
    buildId: Date.now().toString(36),
    content,
    popular,
    areaLinks: AREAS.filter((a) => model.byArea[a.slug].catPages.length).map((a) => ({ name: a.name, href: `/bali/${a.slug}/` })),
    mapConfig: mapsKey
      ? { provider: 'google', key: mapsKey, mapId: process.env.GOOGLE_MAPS_MAP_ID || null }
      : { provider: 'leaflet' }, // demo data only
  };

  rmSync(outDir, { recursive: true, force: true });
  const files = [];
  const write = (path, html, { sitemap = true, priority = '0.6' } = {}) => {
    const file = path.endsWith('.html') || path.endsWith('.xml') || path.endsWith('.txt') ? join(outDir, path) : join(outDir, path, 'index.html');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
    if (sitemap) files.push({ path, priority });
  };

  write('/', homePage(site, model), { priority: '1.0' });
  write('/bali/', hubPage(site, model), { priority: '0.9' });
  for (const area of AREAS) if (model.byArea[area.slug].catPages.length) write(`/bali/${area.slug}/`, areaPage(site, model, area.slug), { priority: '0.8' });
  for (const page of model.pages) write(`/bali/${page.area.slug}/${page.category.slug}/`, categoryPage(site, model, page), { priority: '0.9' });
  for (const p of model.places) write(placePath(p), placePage(site, model, p), { priority: '0.5' });
  write('/about/methodology/', methodologyPage(site), { priority: '0.3' });
  write('/404.html', notFoundPage(site), { sitemap: false });

  const today = new Date().toISOString().slice(0, 10);
  if (!site.demo) {
    write('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map((f) => `  <url><loc>${site.url}${f.path}</loc><lastmod>${today}</lastmod><priority>${f.priority}</priority></url>`).join('\n')}\n</urlset>\n`, { sitemap: false });
  }
  write('/robots.txt', site.demo ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`, { sitemap: false });
  cpSync(join(ROOT, 'public'), outDir, { recursive: true });

  const stats = { pages: files.length, landingPages: model.pages.length, places: model.places.length, demo: site.demo, aiCopy: Object.keys(content).length };
  log(`Built ${stats.pages} pages (${stats.landingPages} area×category guides, ${stats.places} place pages) → ${outDir}${site.demo ? ' [DEMO, noindex]' : ''}`);
  return stats;
}
