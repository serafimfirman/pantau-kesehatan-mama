import { esc } from '../lib/util.js';

export const SITE_NAME = 'Insider Island';

export function layout({ site, title, description, path, body, jsonLd = [], noindex = false, mapConfig = null, ogType = 'website' }) {
  const canonical = site.url + path;
  const robots = noindex || site.demo ? 'noindex,nofollow' : 'index,follow,max-image-preview:large';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0f3d3e">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/app.css?v=${site.buildId}">
${jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body>
${site.demo ? '<div class="demo-banner" role="note"><strong>Preview with sample data.</strong> The businesses, ratings and reviews on this build are fictional placeholders, generated to test the layout. Run the Google Places pipeline to publish real, verified listings.</div>' : ''}
<header class="site-header">
  <div class="wrap header-inner">
    <a class="logo" href="/" aria-label="${SITE_NAME} home"><span class="logo-mark" aria-hidden="true">◐</span> ${SITE_NAME}</a>
    <nav class="main-nav" aria-label="Main">
      <a href="/bali/">Explore map</a>
      <details class="nav-areas"><summary>Areas</summary><div class="nav-pop">${site.areaLinks.map((a) => `<a href="${a.href}">${esc(a.name)}</a>`).join('')}</div></details>
      <a href="/about/methodology/">How we curate</a>
    </nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <p class="logo"><span class="logo-mark" aria-hidden="true">◐</span> ${SITE_NAME}</p>
      <p class="muted">A curated Bali discovery guide built from public Google Maps data and visitor reviews. We have no paid placements; listings are ranked by the method described on our <a href="/about/methodology/">methodology page</a>.</p>
    </div>
    <div><h2 class="footer-h">Areas</h2><ul class="footer-links">${site.areaLinks.map((a) => `<li><a href="${a.href}">${esc(a.name)}</a></li>`).join('')}</ul></div>
    <div><h2 class="footer-h">Popular guides</h2><ul class="footer-links">${site.popular.map((p) => `<li><a href="${p.href}">${esc(p.label)}</a></li>`).join('')}</ul></div>
  </div>
  <div class="wrap legal muted">Ratings, review counts, addresses and review excerpts © their owners, sourced from Google Maps. Review insights are AI-generated summaries of those reviews and may not reflect every visitor’s experience. Always check opening hours before you go.</div>
</footer>
${mapConfig ? `<script>window.II_MAP=${JSON.stringify(mapConfig).replace(/</g, '\\u003c')};</script><script src="/assets/app.js?v=${site.buildId}" defer></script>` : `<script src="/assets/app.js?v=${site.buildId}" defer></script>`}
</body>
</html>`;
}

export const breadcrumbs = (site, items) => ({
  html: `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map((it, i) => i === items.length - 1 ? `<li aria-current="page">${esc(it.name)}</li>` : `<li><a href="${it.path}">${esc(it.name)}</a></li>`).join('')}</ol></nav>`,
  ld: {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: site.url + it.path })),
  },
});

export const faqBlock = (faqs) => faqs.length ? {
  html: `<section class="section faq" id="faq"><h2>Frequently asked questions</h2>${faqs.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>`,
  ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
} : { html: '', ld: null };
