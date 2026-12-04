// Discovery categories. Each maps to Google Places API (New) Text Search queries.
// `includedType` narrows results where Google has a matching place type; categories
// without a clean type (beach clubs, coworking) rely on the text query plus a
// post-filter on returned `types`.
//
// `bestFor` is the closed vocabulary the AI analyser may tag a place with. Awards on
// landing pages ("Best for working", "Best brunch", ...) are computed from these tags.

export const CATEGORIES = [
  {
    slug: 'coffee-shops',
    name: 'Coffee Shops',
    singular: 'coffee shop',
    plural: 'coffee shops',
    schemaType: 'CafeOrCoffeeShop',
    queries: [{ text: 'coffee shop', includedType: 'coffee_shop' }, { text: 'cafe', includedType: 'cafe' }],
    acceptTypes: ['coffee_shop', 'cafe', 'coffee_roastery', 'coffee_stand', 'brunch_restaurant', 'breakfast_restaurant', 'bakery'],
    bestFor: {
      working: 'Best for working',
      specialty_coffee: 'Best specialty coffee',
      brunch: 'Best brunch',
      budget: 'Best affordable option',
      ambience: 'Best atmosphere',
      healthy: 'Best healthy menu',
      pastries: 'Best pastries & bakes',
    },
  },
  {
    slug: 'restaurants',
    name: 'Restaurants',
    singular: 'restaurant',
    plural: 'restaurants',
    schemaType: 'Restaurant',
    queries: [{ text: 'restaurant', includedType: 'restaurant' }],
    acceptTypes: ['restaurant'],
    bestFor: {
      local_food: 'Best Indonesian & Balinese food',
      date_night: 'Best for date night',
      budget: 'Best affordable food',
      groups: 'Best for groups',
      vegan_friendly: 'Best vegan-friendly',
      fine_dining: 'Best fine dining',
      family: 'Best for families',
      sunset_view: 'Best view',
    },
  },
  {
    slug: 'bars-nightlife',
    name: 'Bars & Nightlife',
    singular: 'bar',
    plural: 'bars',
    schemaType: 'BarOrPub',
    queries: [{ text: 'bar', includedType: 'bar' }, { text: 'night club', includedType: 'night_club' }],
    acceptTypes: ['bar', 'night_club', 'pub', 'cocktail_bar', 'wine_bar', 'lounge_bar', 'sports_bar'],
    bestFor: {
      cocktails: 'Best cocktails',
      live_music: 'Best live music',
      dancing: 'Best for dancing',
      chill: 'Best chilled drinks',
      budget: 'Best happy hour & value',
      sunset_view: 'Best sunset drinks',
    },
  },
  {
    slug: 'beach-clubs',
    name: 'Beach Clubs',
    singular: 'beach club',
    plural: 'beach clubs',
    schemaType: 'LocalBusiness',
    queries: [{ text: 'beach club' }],
    // Google has no dedicated beach-club type; require the name or types to suggest it.
    nameMustMatch: /beach\s*club|beach\s*house|club/i,
    acceptTypes: null,
    bestFor: {
      sunset_view: 'Best sunset',
      families: 'Best for families',
      party: 'Best party atmosphere',
      relaxed: 'Most relaxed',
      food: 'Best food',
      value: 'Best value day-beds',
    },
  },
  {
    slug: 'coworking-spaces',
    name: 'Coworking Spaces',
    singular: 'coworking space',
    plural: 'coworking spaces',
    schemaType: 'LocalBusiness',
    queries: [{ text: 'coworking space' }],
    nameMustMatch: /cowork|co-work|hub|office|work/i,
    acceptTypes: null,
    bestFor: {
      fast_wifi: 'Fastest & most reliable Wi-Fi',
      community: 'Best community & events',
      calls: 'Best for calls & meetings',
      day_pass: 'Best day-pass value',
      quiet: 'Best for focus',
    },
  },
  {
    slug: 'things-to-do',
    name: 'Things to Do',
    singular: 'attraction',
    plural: 'things to do',
    schemaType: 'TouristAttraction',
    queries: [{ text: 'things to do', includedType: 'tourist_attraction' }],
    acceptTypes: ['tourist_attraction', 'beach', 'hindu_temple', 'park', 'hiking_area', 'museum', 'art_gallery', 'spa', 'water_park', 'historical_landmark', 'cultural_landmark', 'scenic_spot'],
    bestFor: {
      culture: 'Best for culture',
      nature: 'Best nature spot',
      families: 'Best for families',
      sunset_view: 'Best sunset spot',
      free: 'Best free activity',
      adventure: 'Best adventure',
    },
  },
];

export const CATEGORY_BY_SLUG = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c]));
