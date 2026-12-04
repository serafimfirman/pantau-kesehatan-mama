// Bali discovery areas.
//
// `center` / `radiusKm` define the search circle used for Google Places ingestion. A
// place returned for several areas is assigned to the area whose centre is nearest,
// so neighbouring pages (Canggu / Berawa / Pererenan) never list the same business.
//
// `editorial` is hand-written, human-owned copy. It is the factual base the AI content
// step builds on and the fallback when no AI copy exists, so every page has unique,
// area-specific text even before generation. Review and extend it with local knowledge
// before launch; keep it free of claims about specific businesses.

export const AREAS = [
  {
    slug: 'canggu',
    name: 'Canggu',
    region: 'North Kuta, Badung',
    center: { lat: -8.6480, lng: 115.1360 },
    radiusKm: 1.8,
    neighbors: ['berawa', 'pererenan', 'umalas'],
    editorial: {
      tagline: 'Surf breaks, rice-field shortcuts and Bali’s busiest café strip.',
      intro:
        'Canggu grew from a quiet surf village into one of Bali’s most popular bases for digital nomads and long-stay visitors. Life here revolves around the beach breaks at Batu Bolong and Echo Beach, and the dense run of cafés, restaurants and shops along the main roads in between.',
      gettingAround:
        'Traffic on the main Canggu roads is heavy at peak hours; most people get around by scooter or ride-hailing apps, and many spots are easier to reach early in the morning.',
      bestTime: 'Mornings for cafés and surf, late afternoon for sunset at the beach.',
      categoryNotes: {
        'coffee-shops': 'Canggu has one of the highest concentrations of laptop-friendly cafés on the island, from specialty roasters to all-day brunch spots.',
        restaurants: 'Expect a wide spread of cuisines — health-focused bowls, Mediterranean, Mexican and Japanese next to local warungs serving nasi campur.',
        'bars-nightlife': 'Nightlife clusters around Batu Bolong and Echo Beach, with sunset bars early in the evening and louder venues later on.',
        'beach-clubs': 'Beach clubs here face the west coast, so sunset is the main event.',
        'coworking-spaces': 'Coworking in Canggu is built around the remote-work community, with day passes, meeting rooms and regular events.',
        'things-to-do': 'Beyond the beach, Canggu offers surf lessons, rice-field walks and easy trips to nearby temples on the coast.',
      },
    },
  },
  {
    slug: 'berawa',
    name: 'Berawa',
    region: 'North Kuta, Badung',
    center: { lat: -8.6640, lng: 115.1430 },
    radiusKm: 1.2,
    neighbors: ['canggu', 'umalas', 'seminyak'],
    editorial: {
      tagline: 'Polished cafés, big beach clubs and a growing villa scene.',
      intro:
        'Berawa sits just south-east of central Canggu and has developed its own identity: wide villa streets, a strong brunch culture, gyms and some of Bali’s largest beach clubs on Berawa Beach. It is popular with families and long-stay visitors who want Canggu’s energy with a little more space.',
      gettingAround:
        'Jalan Pantai Berawa is the main spine; most cafés and restaurants are within a short scooter ride of it, and some side streets are walkable.',
      bestTime: 'Late morning for brunch, sunset for the beach clubs.',
      categoryNotes: {
        'coffee-shops': 'Berawa’s cafés lean towards spacious, design-led interiors that suit long brunches and laptop sessions.',
        restaurants: 'Dining in Berawa ranges from casual healthy-food spots to bigger, night-out restaurants close to the beach.',
        'bars-nightlife': 'Nightlife in Berawa is anchored by the beach clubs, with smaller bars along the main road.',
        'beach-clubs': 'Berawa Beach is home to several large-format beach clubs with pools, day-beds and sunset sessions.',
        'coworking-spaces': 'Coworking options in Berawa tend to be quieter than central Canggu, good for focused work.',
        'things-to-do': 'Berawa is a good base for surfing, fitness and family activities near the beach.',
      },
    },
  },
  {
    slug: 'pererenan',
    name: 'Pererenan',
    region: 'Mengwi, Badung',
    center: { lat: -8.6420, lng: 115.1220 },
    radiusKm: 1.4,
    neighbors: ['canggu', 'umalas'],
    editorial: {
      tagline: 'Canggu’s calmer neighbour, with rice fields and a fast-growing food scene.',
      intro:
        'Pererenan lies just west of Canggu across the river and still feels more village-like, with rice fields between new villas. Its food and café scene has grown quickly, attracting people who want good restaurants without Canggu’s traffic.',
      gettingAround:
        'Pererenan is compact; many spots are along the roads leading down to Pererenan Beach and are reachable within minutes by scooter.',
      bestTime: 'Weekday mornings are the quietest; evenings are popular for dinner.',
      categoryNotes: {
        'coffee-shops': 'Cafés in Pererenan are generally calmer than in Canggu, many with garden or rice-field settings.',
        restaurants: 'Pererenan has become a dining destination in its own right, with chef-driven restaurants alongside neighbourhood spots.',
        'bars-nightlife': 'Evenings in Pererenan are more about wine bars and cocktail lounges than big nights out.',
        'beach-clubs': 'The beachfront here is quieter, with a smaller selection of beach venues.',
        'coworking-spaces': 'Fewer dedicated coworking spaces than Canggu, so laptop-friendly cafés fill the gap.',
        'things-to-do': 'Pererenan Beach, sunset walks along the coast and rice-field rides are the main draws.',
      },
    },
  },
  {
    slug: 'umalas',
    name: 'Umalas',
    region: 'North Kuta, Badung',
    center: { lat: -8.6630, lng: 115.1650 },
    radiusKm: 1.5,
    neighbors: ['berawa', 'seminyak', 'canggu'],
    editorial: {
      tagline: 'Leafy residential lanes between Canggu and Seminyak.',
      intro:
        'Umalas is a residential area inland from Berawa and Seminyak, known for villas, international schools and equestrian activities. Its cafés and restaurants serve a large expat community and tend to be relaxed, local favourites rather than tourist hotspots.',
      gettingAround:
        'Umalas has fewer main roads and some narrow lanes; allow extra time and use maps that show small streets.',
      bestTime: 'Any time of day — it is quieter than the coastal strips.',
      categoryNotes: {
        'coffee-shops': 'Umalas cafés are neighbourhood places with gardens, family-friendly spaces and easy parking.',
        restaurants: 'Restaurants here cater to residents, with a mix of international comfort food and Indonesian cooking.',
        'bars-nightlife': 'Nightlife is limited; most residents head to Seminyak or Canggu for a night out.',
        'beach-clubs': 'Umalas is inland; the nearest beach clubs are in Berawa and Seminyak.',
        'coworking-spaces': 'A handful of quiet workspaces serve remote workers living in the area.',
        'things-to-do': 'Horse riding, rice-field cycling and family activities are typical in Umalas.',
      },
    },
  },
  {
    slug: 'seminyak',
    name: 'Seminyak',
    region: 'Kuta, Badung',
    center: { lat: -8.6900, lng: 115.1660 },
    radiusKm: 1.8,
    neighbors: ['umalas', 'kuta', 'berawa'],
    editorial: {
      tagline: 'Boutiques, cocktail bars and Bali’s established dining scene.',
      intro:
        'Seminyak is one of Bali’s longest-established upscale areas, with boutique shopping, design hotels, a mature restaurant scene and beachfront sunset bars. It suits visitors who want polished venues within a walkable area.',
      gettingAround:
        'Central Seminyak is walkable in parts; Jalan Kayu Aya and Jalan Petitenget hold many venues, but traffic builds in the evening.',
      bestTime: 'Sunset on the beach, then dinner and drinks in town.',
      categoryNotes: {
        'coffee-shops': 'Seminyak’s café scene mixes specialty coffee bars with stylish brunch spots between the boutiques.',
        restaurants: 'Seminyak has a deep bench of restaurants, from fine dining to well-known Indonesian institutions.',
        'bars-nightlife': 'Seminyak is one of Bali’s main nightlife areas, especially for cocktails and sunset drinks.',
        'beach-clubs': 'Beach clubs along the Seminyak and Petitenget coast are among the island’s best known for sunset.',
        'coworking-spaces': 'Coworking here is fewer but more central, close to cafés and restaurants.',
        'things-to-do': 'Shopping, spas, the beach and the coastal temple at Petitenget are the main attractions.',
      },
    },
  },
  {
    slug: 'kuta',
    name: 'Kuta',
    region: 'Kuta, Badung',
    center: { lat: -8.7200, lng: 115.1700 },
    radiusKm: 2.0,
    neighbors: ['seminyak', 'jimbaran'],
    editorial: {
      tagline: 'Bali’s original beach town, minutes from the airport.',
      intro:
        'Kuta was the first major tourist hub in Bali and remains busy, budget-friendly and close to the airport. It has a long sandy beach that is good for beginner surfers, big shopping malls and a lively nightlife strip.',
      gettingAround:
        'Kuta is dense and congested; walking works for the beachfront and central streets, ride-hailing for longer trips.',
      bestTime: 'Afternoon surf lessons and sunset on Kuta Beach.',
      categoryNotes: {
        'coffee-shops': 'Kuta has both international chains and independent cafés, often good value.',
        restaurants: 'Dining in Kuta is varied and affordable, with plenty of local warungs and seafood.',
        'bars-nightlife': 'Kuta’s nightlife is loud and late, popular with younger travellers.',
        'beach-clubs': 'Beach venues in Kuta are generally more casual than further north.',
        'coworking-spaces': 'Kuta has a small number of workspaces, mostly suited to short stays near the airport.',
        'things-to-do': 'Beginner surfing, waterparks, shopping and beach sunsets are the classic Kuta activities.',
      },
    },
  },
  {
    slug: 'jimbaran',
    name: 'Jimbaran',
    region: 'South Kuta, Badung',
    center: { lat: -8.7900, lng: 115.1620 },
    radiusKm: 2.5,
    neighbors: ['kuta', 'uluwatu'],
    editorial: {
      tagline: 'A calm bay famous for seafood dinners on the sand.',
      intro:
        'Jimbaran is a crescent bay south of the airport, known for grilled seafood eaten at tables on the beach at sunset and for large resorts on the hills. It is calmer than Kuta and popular with families and couples.',
      gettingAround:
        'Most visitors arrive by car; the beachfront seafood area and the resorts are spread around the bay.',
      bestTime: 'Sunset is the main moment; arrive early for beach tables.',
      categoryNotes: {
        'coffee-shops': 'Jimbaran’s cafés are mostly local and resort-based, with a few independent spots.',
        restaurants: 'Grilled seafood on the beach is the signature, alongside resort restaurants with views.',
        'bars-nightlife': 'Nightlife is relaxed, focused on sunset bars and resort lounges.',
        'beach-clubs': 'Beach venues in Jimbaran are mostly resort-attached and quieter.',
        'coworking-spaces': 'Dedicated coworking is limited; cafés and resorts usually fill the gap.',
        'things-to-do': 'The fish market, the bay at sunset and nearby cultural parks are common highlights.',
      },
    },
  },
  {
    slug: 'uluwatu',
    name: 'Uluwatu',
    region: 'South Kuta, Badung (Bukit Peninsula)',
    center: { lat: -8.8150, lng: 115.1000 },
    radiusKm: 5.0,
    neighbors: ['jimbaran'],
    editorial: {
      tagline: 'Clifftop sunsets, world-class surf and hidden beaches.',
      intro:
        'Uluwatu covers the western Bukit Peninsula, with dramatic limestone cliffs, famous surf breaks and beaches reached by steps down the cliffs. Venues are spread out along the coast, many with ocean views.',
      gettingAround:
        'Distances are larger than in Canggu or Seminyak and the roads are hilly; a scooter or driver is essential.',
      bestTime: 'Golden hour for clifftop views; early mornings for surf.',
      categoryNotes: {
        'coffee-shops': 'Uluwatu’s cafés are popular with surfers and often open early, many with views or garden seating.',
        restaurants: 'Restaurants range from surf-town warungs to clifftop dining with sunset views.',
        'bars-nightlife': 'Evenings centre on clifftop sunset venues rather than late-night clubs.',
        'beach-clubs': 'Uluwatu’s beach clubs are often built into the cliffs, with lifts or stairs to the sea.',
        'coworking-spaces': 'Coworking is spread out; check opening hours and Wi-Fi before committing to a day.',
        'things-to-do': 'The clifftop temple, its sunset dance performance, surf breaks and cliff beaches are the highlights.',
      },
    },
  },
  {
    slug: 'sanur',
    name: 'Sanur',
    region: 'Denpasar',
    center: { lat: -8.6880, lng: 115.2620 },
    radiusKm: 2.5,
    neighbors: ['ubud'],
    editorial: {
      tagline: 'Sunrise coast, a long beach path and a slower pace.',
      intro:
        'Sanur is on Bali’s east coast and is known for calm, reef-protected water, a long seaside promenade and sunrise rather than sunset. It is relaxed, family-friendly and the departure point for fast boats to Nusa Penida and Nusa Lembongan.',
      gettingAround:
        'The beachfront path is great for walking or cycling; Jalan Danau Tamblingan holds many restaurants and cafés.',
      bestTime: 'Sunrise walks along the beach path; evenings for dinner on the main street.',
      categoryNotes: {
        'coffee-shops': 'Sanur’s cafés are relaxed and often close to the beach path, good for early starts.',
        restaurants: 'Dining in Sanur is unpretentious, with long-running local favourites and beachside seafood.',
        'bars-nightlife': 'Nightlife is low-key: beach bars, live music and quiet drinks.',
        'beach-clubs': 'Sanur’s beach venues are calmer, suited to families and daytime swimming.',
        'coworking-spaces': 'A small but established remote-work scene, quieter than the west coast.',
        'things-to-do': 'Cycling the beach path, snorkelling, boats to the Nusa islands and museums are common activities.',
      },
    },
  },
  {
    slug: 'ubud',
    name: 'Ubud',
    region: 'Gianyar',
    center: { lat: -8.5070, lng: 115.2630 },
    radiusKm: 3.0,
    neighbors: ['sanur'],
    editorial: {
      tagline: 'Bali’s cultural heart, among rice terraces and jungle valleys.',
      intro:
        'Ubud is in Bali’s inland hills and is known for traditional arts, temples, yoga and wellness, and rice terraces in the surrounding villages. Its café and restaurant scene leans towards healthy, plant-based and Balinese food.',
      gettingAround:
        'Central Ubud is walkable but hilly; drivers or scooters are needed for terraces, waterfalls and outlying villages.',
      bestTime: 'Early mornings for terraces and walks before the heat and crowds.',
      categoryNotes: {
        'coffee-shops': 'Ubud cafés often have jungle or rice-field views and a strong focus on healthy menus.',
        restaurants: 'Ubud is one of the best places in Bali for Balinese cooking and plant-based restaurants.',
        'bars-nightlife': 'Nightlife is gentle — live music bars, cocktail spots and dance performances.',
        'beach-clubs': 'Ubud is inland; for beach clubs, head to Sanur or the west coast.',
        'coworking-spaces': 'Ubud has a long-standing coworking community, often with a wellness angle.',
        'things-to-do': 'Rice terraces, the monkey forest, temples, palace dance performances and wellness are the essentials.',
      },
    },
  },
];

export const AREA_BY_SLUG = Object.fromEntries(AREAS.map((a) => [a.slug, a]));
