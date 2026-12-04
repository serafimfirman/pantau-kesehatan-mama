// Centralised business database (SQLite via Node's built-in node:sqlite).
//
// Google Maps Platform terms allow storing a Place ID indefinitely, but other Places
// content (name, address, coordinates, rating, reviews...) may only be cached for a
// limited period (30 days at the time of writing — check the current Service Specific
// Terms). Every Google-sourced row therefore carries `google_fetched_at`; `refresh`
// re-fetches before expiry and `purge` hides anything that has gone stale.

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS places (
  place_id          TEXT PRIMARY KEY,           -- Google Place ID (storable indefinitely)
  slug              TEXT UNIQUE NOT NULL,
  area_slug         TEXT NOT NULL,
  category_slug     TEXT NOT NULL,
  -- Google-sourced fields (cache-limited) --------------------------------------
  name              TEXT,
  address           TEXT,
  lat               REAL,
  lng               REAL,
  rating            REAL,
  review_count      INTEGER,
  price_level       TEXT,                       -- PRICE_LEVEL_INEXPENSIVE ... VERY_EXPENSIVE
  price_range       TEXT,                       -- e.g. "IDR 50,000–100,000" from priceRange
  website           TEXT,
  phone             TEXT,
  google_maps_uri   TEXT,
  primary_type      TEXT,
  types_json        TEXT,
  business_status   TEXT,
  hours_json        TEXT,
  google_fetched_at TEXT,                       -- ISO timestamp of last successful fetch
  -- Editorial / owned fields ---------------------------------------------------
  instagram         TEXT,
  facebook          TEXT,
  tiktok            TEXT,
  hidden            INTEGER NOT NULL DEFAULT 0, -- editor kill-switch
  editor_note       TEXT,
  is_demo           INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_places_area_cat ON places(area_slug, category_slug);

-- Raw reviews returned by Place Details (max 5 per place). Kept only as long as the
-- Places cache window allows, used as input for the AI analysis and for short quotes.
CREATE TABLE IF NOT EXISTS reviews (
  place_id      TEXT NOT NULL,
  review_name   TEXT NOT NULL,                 -- Google resource name, stable per review
  rating        REAL,
  text          TEXT,
  language      TEXT,
  author_name   TEXT,
  author_uri    TEXT,
  author_photo  TEXT,
  publish_time  TEXT,
  relative_time TEXT,
  google_maps_uri TEXT,
  fetched_at    TEXT NOT NULL,
  PRIMARY KEY (place_id, review_name)
);

-- Google's own Gemini-generated review summary, when the project has access.
CREATE TABLE IF NOT EXISTS google_summaries (
  place_id     TEXT PRIMARY KEY,
  text         TEXT,
  disclosure   TEXT,
  reviews_uri  TEXT,
  fetched_at   TEXT NOT NULL
);

-- AI review insights per place.
CREATE TABLE IF NOT EXISTS insights (
  place_id        TEXT PRIMARY KEY,
  summary         TEXT,
  loves_json      TEXT,
  pros_json       TEXT,
  cons_json       TEXT,
  highlights_json TEXT,
  best_for_json   TEXT,
  quotes_json     TEXT,
  confidence      TEXT,                       -- low | medium | high
  source_reviews  INTEGER,                    -- how many reviews the analysis was based on
  input_hash      TEXT,                       -- skip re-analysis when inputs are unchanged
  model           TEXT,
  generated_at    TEXT NOT NULL
);

-- AI-assisted SEO copy per landing page (key = "area" or "area/category").
CREATE TABLE IF NOT EXISTS page_content (
  page_key      TEXT PRIMARY KEY,
  title         TEXT,
  meta          TEXT,
  h1            TEXT,
  intro_json    TEXT,
  tips_json     TEXT,
  faqs_json     TEXT,
  input_hash    TEXT,
  model         TEXT,
  approved      INTEGER NOT NULL DEFAULT 0,  -- set to 1 after human review
  generated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  kind       TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at   TEXT,
  stats_json TEXT
);
`;

export function openDb(path = process.env.DB_PATH || 'data/insider-island.db') {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

export const json = {
  parse: (s, fallback = null) => {
    if (s == null) return fallback;
    try { return JSON.parse(s); } catch { return fallback; }
  },
  str: (v) => (v == null ? null : JSON.stringify(v)),
};

export function logRun(db, kind, fn) {
  const started = new Date().toISOString();
  const { lastInsertRowid } = db.prepare('INSERT INTO runs (kind, started_at) VALUES (?, ?)').run(kind, started);
  return Promise.resolve(fn()).then((stats) => {
    db.prepare('UPDATE runs SET ended_at = ?, stats_json = ? WHERE id = ?').run(new Date().toISOString(), JSON.stringify(stats ?? {}), lastInsertRowid);
    return stats;
  });
}
