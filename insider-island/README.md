# Insider Island — Bali Local Discovery Map

A curated Bali discovery directory: coffee shops, restaurants, bars, beach clubs, coworking spaces and things to do, organised by **area** and **category**. Each place has verified Google data, AI review insights, and a spot on an interactive map. Every area and every area × category combination gets its own indexable landing page.

```
Google Places API (New) ──► SQLite (central DB) ──► Claude (review insights + SEO copy) ──► static site (dist/)
        ingest / refresh            purge (cache window)          analyze / content                 build
```

## Quick start

```bash
cd insider-island
npm install
npm run demo     # fictional sample data → dist/ (noindex, with a banner)
npm run serve    # http://localhost:4321
npm test
```

With real data:

```bash
cp .env.example .env          # fill in the keys
npm run ingest                # all areas × categories (or: -- --areas berawa --categories coffee-shops)
npm run analyze               # AI review insights per place
npm run content               # AI SEO copy per landing page (stored unapproved for review)
npm run build                 # → dist/
```

`npm run pipeline` (refresh → purge → analyze → content → build) is the command for a weekly cron job; see `ops/refresh-and-deploy.yml`.

## What gets generated

| URL | Content |
|---|---|
| `/` | Home: areas and the most popular guides |
| `/bali/` | Full Bali map: every listed place, filter by area / category / rating, switch between map and list |
| `/bali/{area}/` | Area guide: intro, stats, top 3 per category, area map, local tips, FAQ, nearby areas |
| `/bali/{area}/{category}/` | e.g. `/bali/berawa/coffee-shops/`: top 10 ranking, "best for" awards, map + list, pros/cons, FAQ, internal links |
| `/bali/places/{slug}/` | Place page: details, rating, last-verified date, insights, quotes, map, directions, similar places |
| `/about/methodology/` | Data sources, criteria, ranking, AI disclosure |
| `sitemap.xml`, `robots.txt` | Real builds only; demo builds are `noindex` and disallowed |

A landing page is only generated when at least `MIN_LISTINGS_FOR_PAGE` (default 4) places qualify, and only those pages are linked. This avoids thin or near-empty pages.

## Data per place

| Field | Source |
|---|---|
| Name, address, coordinates, Google rating, review count, price level / range, website, phone, opening hours, Google Maps link | Google Places API (New): Place Details |
| Last-verified date | `google_fetched_at`, shown on every listing |
| Category, area | Text Search per area × category; area is set by the nearest area centre so neighbouring pages never list the same place |
| Instagram / Facebook / TikTok, editor note, hide flag | Editorial columns in the `places` table (never overwritten by refreshes) |
| What people love, pros, cons, highlights, "best for" tags, quotes | Claude, from the place's Google reviews (`src/analyze.js`) |

Nothing is invented. Places need ≥ `MIN_REVIEWS` (25) Google reviews and ≥ `MIN_RATING` (4.0) to be listed.

## Ranking (`src/rank.js`)

Score = 65% Bayesian Google rating (so a 4.9★ with 12 reviews does not beat a 4.7★ with 2,000) + 25% log-scaled review volume + 10% information quality, with a small penalty when the AI finds many recurring complaints. "Best for …" awards (best for working, best specialty coffee, best brunch, best affordable food…) are given from the AI `best_for` tags, and each award goes to a different place. The vocabulary of tags per category is in `config/categories.js`.

## AI review analysis (`src/analyze.js`)

- Model: `claude-opus-5-5` by default (`CLAUDE_MODEL`, `CLAUDE_EFFORT`), with Zod-validated structured output and server-side refusal fallbacks (`fallbacks: "default"`) turned on.
- The prompt only allows claims found in the reviews. Cons stay empty when reviewers report no problems.
- Quotes are checked in code: they must be word-for-word substrings of a real review and no longer than 25 words, and they keep the reviewer's name and profile link.
- Analysis is skipped when the input hash is unchanged, so weekly runs only pay for places whose reviews changed.
- **Limitation:** Place Details returns at most **5 reviews** per place. Each insight records how many reviews it used and a confidence level, and the page says so. If your Google Cloud project has access to Google's Gemini-powered `reviewSummary` field, set `PLACES_USE_REVIEW_SUMMARY=1`: it is stored, shown with Google's disclosure, and passed to the analysis as extra input.

## SEO copy (`src/content.js`)

Every page always has unique content, even before any AI copy exists:
1. **Data-driven blocks** computed per page: at-a-glance stats, price mix, awards, and FAQs answered from the data ("Which coffee shop in Berawa has the highest Google rating?").
2. **Hand-written editorial** per area and per category in `config/areas.js` (character, getting around, best time). **Review and extend this text with local knowledge before launch.**
3. **AI copy** (title, meta description, H1, intro, tips, extra FAQs), generated only from (1) and (2) plus the listed places' insights. It is stored with `approved = 0`. Set `REQUIRE_APPROVED_CONTENT=1` so builds only use copy a person has approved:
   ```sql
   UPDATE page_content SET approved = 1 WHERE page_key = 'berawa/coffee-shops';
   ```

Structured data: `BreadcrumbList`, `ItemList` (category pages), `FAQPage`, `CollectionPage`, and `CafeOrCoffeeShop` / `Restaurant` / `BarOrPub` / `TouristAttraction` / `LocalBusiness` (place pages). `aggregateRating` is **intentionally left out**: Google's review-snippet guidelines don't allow marking up ratings that were collected on another site (Google Maps). Adding it would risk a manual action.

## Google Maps Platform compliance (read before launch)

These rules shaped the architecture. Check the current Google Maps Platform Terms and Places API policies, because they change.
- **Caching:** only the Place ID may be stored indefinitely. Other Places content may only be cached for a limited time (30 days at the time of writing, set with `PLACES_CACHE_DAYS`). The pipeline refreshes weekly. `purge` runs before every build and deletes reviews and insights, and blanks the Google fields, for anything older than the window. Pre-rendered HTML must be rebuilt at least that often too. The weekly job does this.
- **Map:** Places content must not be shown on a non-Google map. Real builds therefore **require** `GOOGLE_MAPS_BROWSER_KEY` (Maps JavaScript API) and fail without it. Leaflet/OpenStreetMap is used only for the fictional demo data.
- **Attribution:** listings say ratings come from Google Maps, quotes credit the author with a link, and Google review summaries show Google's disclosure text.
- **AI summaries of reviews:** using Google review text as AI input to produce derived summaries may be restricted by Google's terms on derived content. Get a legal check before launch. The safest options are Google's own `reviewSummary` field and/or reviews from sources you have rights to. The pipeline supports both: `google_summaries` plus your own `reviews` rows.

## Configuration

See `.env.example`. Useful thresholds: `MIN_REVIEWS`, `MIN_RATING`, `MIN_LISTINGS_FOR_PAGE`, `PLACES_REFRESH_AFTER_DAYS`, `PLACES_CACHE_DAYS`. Areas (centre, radius, neighbours, editorial copy) are in `config/areas.js`. Categories (search queries, accepted types, "best for" labels) are in `config/categories.js`. Adding a new area or category is a config change.

## Project layout

```
config/            areas.js, categories.js         ← editorial + search configuration
src/cli.js         commands (ingest, refresh, analyze, content, purge, build, pipeline, demo)
src/ingest.js      Places discovery, refresh, cache purge
src/analyze.js     AI review insights (+ quote verification)
src/content.js     AI SEO copy per landing page
src/rank.js        eligibility, scoring, awards, page stats
src/model.js       which pages exist and what they list
src/build.js       static site generator (+ sitemap, robots)
src/templates/     HTML templates and JSON-LD
public/assets/     app.css, app.js (explorer: filters, list/map toggle, pins), vendored Leaflet (demo only)
ops/               example weekly refresh workflow
```

## Not done yet / next steps

- Not yet run against the live Google Places and Claude APIs (no keys in the development environment). Do a first ingest on one area and one category (`npm run ingest -- --areas berawa --categories coffee-shops`) and check the results by hand.
- Social links (Instagram/Facebook/TikTok) aren't in the Places API. Fill them in through the editorial columns, or build a small admin UI or Google Sheet sync.
- Hero images: Places photos have their own attribution and caching rules. Original photography is better for SEO.
- An admin screen for approving AI copy and hiding places. For now this is done with SQL.
