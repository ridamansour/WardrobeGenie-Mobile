/**
 * The garment taxonomy: 7 categories, 27 types, 19 detectable details.
 *
 * Taken from the prototype's "Clothes › Item details" screen, which in turn
 * mirrors what the detection model in WardrobeGenie-API returns (see
 * `CATEGORY_MAP` in `src/main/main.py` there). Keeping the same vocabulary on
 * both sides means a detected garment maps straight onto a local record.
 *
 * Every id doubles as a translation key — `tops` reads from `categories.tops`,
 * `shirtBlouse` from `types.shirtBlouse`. Ids are never shown to the user, so
 * they stay stable while the wording changes per language.
 */

export const CATEGORIES = [
  'tops',
  'bottoms',
  'onePiece',
  'outerwear',
  'shoes',
  'headNeck',
  'accessories',
] as const;

export type CategoryId = (typeof CATEGORIES)[number];

/**
 * Which types belong to each category.
 *
 * Order matters: the first type of a category is the default when the user
 * switches category on the item-details screen.
 */
export const TYPES_BY_CATEGORY = {
  tops: ['shirtBlouse', 'tshirtSweatshirt', 'sweater', 'cardigan', 'vest'],
  bottoms: ['pants', 'shorts', 'skirt', 'tights', 'legWarmer'],
  onePiece: ['dress', 'jumpsuit'],
  outerwear: ['jacket', 'coat', 'cape'],
  shoes: ['shoe', 'sock'],
  headNeck: ['hat', 'headCovering', 'scarf', 'tie', 'glasses'],
  accessories: ['bagWallet', 'belt', 'watch', 'glove', 'umbrella'],
} as const satisfies Record<CategoryId, readonly string[]>;

export type GarmentTypeId = (typeof TYPES_BY_CATEGORY)[CategoryId][number];

/** Flat list of all 27 types, in category order. */
export const ALL_TYPES = CATEGORIES.flatMap(
  (category) => TYPES_BY_CATEGORY[category],
) as GarmentTypeId[];

/** Reverse lookup: which category a type belongs to. */
export const CATEGORY_OF_TYPE = Object.fromEntries(
  CATEGORIES.flatMap((category) =>
    TYPES_BY_CATEGORY[category].map((type) => [type, category] as const),
  ),
) as Record<GarmentTypeId, CategoryId>;

/** The default type when a category is picked. */
export function defaultTypeFor(category: CategoryId): GarmentTypeId {
  return TYPES_BY_CATEGORY[category][0];
}

/**
 * Categories that occupy the torso *and* the legs at once.
 *
 * An outfit may hold a one-piece or a top-plus-bottom, never both — the same
 * constraint the API's `generate_valid_outfits` applies.
 */
export const ONE_PIECE_CATEGORIES: readonly CategoryId[] = ['onePiece'];

/**
 * The 19 construction details the model can spot: collars, pockets, zips and
 * the like. They feed how dressy a piece reads, so the user can correct them.
 */
export const GARMENT_PARTS = [
  'hood',
  'collar',
  'lapel',
  'epaulette',
  'sleeve',
  'pocket',
  'neckline',
  'buckle',
  'zipper',
  'applique',
  'bead',
  'bow',
  'flower',
  'fringe',
  'ribbon',
  'rivet',
  'ruffle',
  'sequin',
  'tassel',
] as const;

export type GarmentPartId = (typeof GARMENT_PARTS)[number];

export const MATERIALS = ['cotton', 'wool', 'denim', 'leather', 'linen', 'polyester'] as const;
export type MaterialId = (typeof MATERIALS)[number];

export const PATTERNS = ['solid', 'striped', 'checkered', 'floral', 'printed'] as const;
export type PatternId = (typeof PATTERNS)[number];

export const GARMENT_FITS = ['slim', 'regular', 'oversized'] as const;
export type GarmentFitId = (typeof GARMENT_FITS)[number];

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type SeasonId = (typeof SEASONS)[number];

export const OCCASIONS = [
  'work',
  'university',
  'casual',
  'formal',
  'dateNight',
  'wedding',
  'sport',
  'travel',
] as const;
export type OccasionId = (typeof OCCASIONS)[number];

export const STYLE_INTENTS = [
  'minimal',
  'elegant',
  'relaxed',
  'bold',
  'playful',
  'smart',
] as const;
export type StyleIntentId = (typeof STYLE_INTENTS)[number];

/** Formality and warmth are stored 0–100, matching the prototype's sliders. */
export const SCALE_MIN = 0;
export const SCALE_MAX = 100;
export const SCALE_DEFAULT = 50;

/** Translation-key builders, so screens never hand-assemble key strings. */
export const tKey = {
  category: (id: CategoryId) => `categories.${id}` as const,
  type: (id: GarmentTypeId) => `types.${id}` as const,
  part: (id: GarmentPartId) => `parts.${id}` as const,
  material: (id: MaterialId) => `materials.${id}` as const,
  pattern: (id: PatternId) => `patterns.${id}` as const,
  season: (id: SeasonId) => `seasons.${id}` as const,
  occasion: (id: OccasionId) => `occasions.${id}` as const,
  styleIntent: (id: StyleIntentId) => `styleIntents.${id}` as const,
};
