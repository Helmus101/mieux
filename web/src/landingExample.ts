// A real result, captured from the live API on 2026-12-14 (Open Food Facts + Open Prices, promotions excluded). Not an illustration:
// numbers, names and images are the ones the app returned for this scan. The cheapest alternative is also the best score per euro,
// so no separate "best value" row is shown. Refresh it when the data moves a lot.
export const LANDING_EXAMPLE = {
  date: '2026-12-14',
  scanned: { name: 'Excellence 70% cacao noir intense', brand: 'Lindt', size: '100 g', score: 41, perKgCents: 2519, packCents: 252, img: 'https://images.openfoodfacts.org/images/products/304/692/002/2651/front_en.159.200.jpg' },
  alts: [
    { key: 'cheap', name: 'Chocolat noir 70% cacao', brand: 'Eco', score: 45, perKgCents: 1000, packCents: 100, img: 'https://images.openfoodfacts.org/images/products/345/097/005/5499/front_fr.41.200.jpg' },
    { key: 'qualityPriced', name: '80% cacao noir', brand: 'Sélection Carrefour', score: 49, perKgCents: 2025, packCents: 162, img: 'https://images.openfoodfacts.org/images/products/356/007/066/9981/front_fr.106.200.jpg' },
  ],
} as const;
