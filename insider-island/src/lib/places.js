// Minimal client for Google Places API (New).
// Docs: https://developers.google.com/maps/documentation/places/web-service/op-overview
//
// Cost control: Text Search asks only for IDs/location/types (cheap SKU); full details
// (rating, reviews, website...) are fetched once per place with Place Details.

const BASE = 'https://places.googleapis.com/v1';

const SEARCH_FIELDS = [
  'places.id', 'places.displayName', 'places.location', 'places.types',
  'places.primaryType', 'places.businessStatus', 'nextPageToken',
].join(',');

const DETAIL_FIELDS = [
  'id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount',
  'priceLevel', 'priceRange', 'websiteUri', 'nationalPhoneNumber', 'googleMapsUri',
  'primaryType', 'types', 'businessStatus', 'regularOpeningHours', 'reviews',
];

function apiKey() {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error('GOOGLE_PLACES_API_KEY is not set (see .env.example).');
  return key;
}

async function call(url, { method = 'GET', fieldMask, body } = {}, attempt = 0) {
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey(),
      'X-Goog-FieldMask': fieldMask,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if ((res.status === 429 || res.status >= 500) && attempt < 4) {
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    return call(url, { method, fieldMask, body }, attempt + 1);
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Places API ${res.status}: ${text.slice(0, 500)}`);
  }
  return res.json();
}

/** Text Search around a point. Returns up to `maxPages` × 20 lightweight results. */
export async function searchText({ textQuery, includedType, center, radiusM, maxPages = 3 }) {
  const out = [];
  let pageToken;
  for (let page = 0; page < maxPages; page++) {
    const body = {
      textQuery,
      pageSize: 20,
      languageCode: 'en',
      regionCode: 'ID',
      locationBias: { circle: { center: { latitude: center.lat, longitude: center.lng }, radius: Math.min(radiusM, 50000) } },
      ...(includedType ? { includedType } : {}),
      ...(pageToken ? { pageToken } : {}),
    };
    const data = await call(`${BASE}/places:searchText`, { method: 'POST', fieldMask: SEARCH_FIELDS, body });
    out.push(...(data.places ?? []));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  return out;
}

/** Place Details with ratings, reviews (max 5, as returned by Google) and metadata. */
export async function getDetails(placeId, { withReviewSummary = false } = {}) {
  const fields = withReviewSummary ? [...DETAIL_FIELDS, 'reviewSummary'] : DETAIL_FIELDS;
  return call(`${BASE}/places/${encodeURIComponent(placeId)}?languageCode=en`, { fieldMask: fields.join(',') });
}

export function formatPriceRange(priceRange) {
  if (!priceRange?.startPrice) return null;
  const fmt = (p) => `${p.currencyCode} ${Number(p.units ?? 0).toLocaleString('en-US')}`;
  return priceRange.endPrice ? `${fmt(priceRange.startPrice)}–${Number(priceRange.endPrice.units ?? 0).toLocaleString('en-US')}` : `${fmt(priceRange.startPrice)}+`;
}

export function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
