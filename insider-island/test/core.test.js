import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { verifyQuotes } from '../src/analyze.js';
import { bayesian, scorePlaces } from '../src/rank.js';
import { assignArea } from '../src/ingest.js';
import { openDb } from '../src/lib/db.js';
import { seedDemo } from '../src/demo-seed.js';
import { build } from '../src/build.js';

test('quotes must be verbatim and short', () => {
  const reviews = [{ text: 'The flat white was  excellent and the staff remembered my name every morning.', author_name: 'A' }];
  const ok = verifyQuotes([{ review_index: 0, excerpt: 'The flat white was excellent and the staff remembered my name' }], reviews);
  assert.equal(ok.length, 1);
  assert.equal(ok[0].author, 'A');
  assert.equal(verifyQuotes([{ review_index: 0, excerpt: 'The flat white was the best in Bali' }], reviews).length, 0);
  assert.equal(verifyQuotes([{ review_index: 3, excerpt: 'The flat white was excellent' }], reviews).length, 0);
});

test('ranking is not a pure rating sort', () => {
  assert.ok(bayesian(4.7, 2000) > bayesian(4.9, 12));
  const ranked = scorePlaces([
    { place_id: 'a', rating: 4.9, review_count: 15 },
    { place_id: 'b', rating: 4.7, review_count: 2500, website: 'x', address: 'y' },
  ]);
  assert.equal(ranked[0].place_id, 'b');
});

test('nearest-centre area assignment', () => {
  assert.equal(assignArea({ lat: -8.6640, lng: 115.1430 }), 'berawa');
  assert.equal(assignArea({ lat: -8.5070, lng: 115.2630 }), 'ubud');
  assert.equal(assignArea({ lat: -8.30, lng: 115.50 }), null);
});

test('demo build: unique titles & descriptions, valid JSON-LD, noindex', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ii-'));
  const db = openDb(join(dir, 't.db'));
  seedDemo(db);
  const out = join(dir, 'dist');
  build(db, { outDir: out, log: () => {} });
  const pages = [];
  const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : f === 'index.html' && pages.push(p); });
  walk(out);
  const titles = new Set(), metas = new Set();
  for (const p of pages) {
    const html = readFileSync(p, 'utf8');
    const t = html.match(/<title>(.*?)<\/title>/)[1];
    const m = html.match(/<meta name="description" content="(.*?)">/)[1];
    assert.ok(!titles.has(t), `duplicate title ${t}`); titles.add(t);
    assert.ok(!metas.has(m), `duplicate description on ${p}`); metas.add(m);
    assert.match(html, /noindex/);
    for (const [, j] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) JSON.parse(j);
    assert.doesNotMatch(html, /aggregateRating/);
  }
  assert.ok(pages.length > 100);
});
