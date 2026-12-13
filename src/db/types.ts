/**
 * Local database model.
 *
 * `Garment` is the app-facing shape; `GarmentRow` is exactly what SQLite stores.
 * The two differ because SQLite has no boolean and no array type, so booleans
 * are 0/1 integers and lists are JSON strings. `src/db/mappers.ts` is the only
 * place allowed to convert between them.
 *
 * Date conventions, used everywhere in this app:
 *   - a day        → `YYYY-MM-DD`            e.g. "2026-12-05"
 *   - an instant   → ISO 8601 UTC            e.g. "2026-12-05T14:30:00.000Z"
 */

import type {
  CategoryId,
  GarmentFitId,
  GarmentPartId,
  GarmentTypeId,
  MaterialId,
  OccasionId,
  PatternId,
  SeasonId,
  StyleIntentId,
} from '@/constants/taxonomy';

/** A day, `YYYY-MM-DD`. */
export type DayString = string;

/** An instant, ISO 8601 in UTC. */
export type InstantString = string;

/** One piece of clothing, as the app uses it. */
export type Garment = {
  id: string;
  name: string;
  category: CategoryId;
  type: GarmentTypeId;
  /** Dominant colour as `#rrggbb`, or null when unknown. */
  primaryColor: string | null;
  secondaryColor: string | null;
  material: MaterialId | null;
  pattern: PatternId | null;
  /** How it is cut, or null when unknown. */
  fit: GarmentFitId | null;
  seasons: SeasonId[];
  /** Construction details found on the piece: collar, pocket, zipper… */
  parts: GarmentPartId[];
  /** Free-text labels the user adds, e.g. "Layering", "Everyday". */
  tags: string[];
  notes: string | null;
  /** 0 = relaxed, 100 = formal. */
  formality: number;
  /** 0 = hot weather, 100 = cold weather. */
  warmth: number;
  /** Local file URI of the photo. Photos never leave the phone. */
  imageUri: string | null;
  isFavourite: boolean;
  inLaundry: boolean;
  /** When a piece in the wash becomes available again. */
  laundryBackOn: DayString | null;
  wornCount: number;
  lastWornAt: DayString | null;
  createdAt: InstantString;
  updatedAt: InstantString;
};

/** What a caller supplies to create a garment; the rest is filled in. */
export type GarmentDraft = {
  name: string;
  category: CategoryId;
  type: GarmentTypeId;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  material?: MaterialId | null;
  pattern?: PatternId | null;
  fit?: GarmentFitId | null;
  seasons?: SeasonId[];
  parts?: GarmentPartId[];
  tags?: string[];
  notes?: string | null;
  formality?: number;
  warmth?: number;
  imageUri?: string | null;
  isFavourite?: boolean;
  /**
   * What the piece looks like to CLIP, when it came from a photo the
   * embedder could read. Stored in its own table, not on the garment.
   */
  embedding?: StoredEmbedding | null;
};

/** A garment's CLIP vector, and the graph that made it. */
export type StoredEmbedding = {
  /** See `EMBEDDER_ID` in services/embedding. */
  model: string;
  /** 512 float32s, unit length. */
  vector: Float32Array;
};

/** Fields an edit may change. Everything is optional — edits are partial. */
export type GarmentPatch = Partial<Omit<Garment, 'id' | 'createdAt' | 'updatedAt'>>;

/** The raw SQLite row. Booleans are 0/1; lists are JSON strings. */
export type GarmentRow = {
  id: string;
  name: string;
  category: string;
  type: string;
  primary_color: string | null;
  secondary_color: string | null;
  material: string | null;
  pattern: string | null;
  fit: string | null;
  seasons: string;
  parts: string;
  tags: string;
  notes: string | null;
  formality: number;
  warmth: number;
  image_uri: string | null;
  is_favourite: number;
  in_laundry: number;
  laundry_back_on: string | null;
  worn_count: number;
  last_worn_at: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * One wearing of one garment.
 *
 * Kept as its own table rather than just a counter on the garment, because the
 * Dashboard needs "worn this week", which a running total cannot answer.
 */
export type WearEntry = {
  id: string;
  garmentId: string;
  wornOn: DayString;
  createdAt: InstantString;
};

export type WearEntryRow = {
  id: string;
  garment_id: string;
  worn_on: string;
  created_at: string;
};

/**
 * Something the user is dressing for on a given day.
 *
 * `outfitName` is what separates the two states the prototype draws: null means
 * the day is still open and Genie offers to find something, a name means the
 * look is settled and the card offers to open it instead.
 */
export type Plan = {
  id: string;
  title: string;
  /** The line under the title, e.g. "With Lina and Omar". */
  subtitle: string | null;
  occasion: OccasionId | null;
  styleIntent: StyleIntentId | null;
  plannedOn: DayString;
  /** The chosen look's name, or null while the day is still undecided. */
  outfitName: string | null;
  /** The saved outfit it was settled with, when one was picked. */
  outfitId: string | null;
  /** A plan being dressed for together, which adds the matching-plan link. */
  isGroup: boolean;
  createdAt: InstantString;
  updatedAt: InstantString;
};

export type PlanRow = {
  id: string;
  title: string;
  subtitle: string | null;
  occasion: string | null;
  style_intent: string | null;
  planned_on: string;
  outfit_name: string | null;
  outfit_id: string | null;
  is_group: number;
  created_at: string;
  updated_at: string;
};

/**
 * Where a twin stands with the user.
 *
 * `request` is someone who asked to connect and is waiting for an answer;
 * `requested` is the reverse. `blocked` hides them everywhere until the user
 * unblocks them in Settings › Privacy. `declined` is kept rather than deleted so that
 * "Not now" can be undone and the person is not suggested again.
 */
export type TwinRelation =
  | 'friend'
  | 'request'
  | 'requested'
  | 'suggested'
  | 'declined'
  | 'blocked';

export const TWIN_RELATIONS: readonly TwinRelation[] = [
  'friend',
  'request',
  'requested',
  'suggested',
  'declined',
  'blocked',
];

/** One garment drawn in a twin's shared board or look. */
export type SharedPiece = {
  type: GarmentTypeId;
  /** `#rrggbb`. */
  color: string;
  /** True when this piece is like one the user owns. */
  yours?: boolean;
};

/** A board a twin shares with the user. */
export type TwinBoard = {
  id: string;
  name: string;
  outfitCount: number;
  /** Whether the user may only look, or also add ideas. */
  access: 'view' | 'add';
  /** Up to four pieces, one from each of its first outfits. */
  thumbs: SharedPiece[];
};

/** How a twin wears a piece like one the user owns. */
export type TwinLook = {
  title: string;
  /** The user's own piece it is like, by name: "Olive jacket". */
  likeYour: string;
  pieces: SharedPiece[];
};

/** What a twin has said about the user's outfits. */
export type TwinTake = {
  likedCount: number;
  outfitName: string;
  quote: string;
};

/** Someone whose wardrobe overlaps the user's. Computed elsewhere, read here. */
export type StyleTwin = {
  id: string;
  name: string;
  /** "@lina.h", or null when they have no public handle. */
  handle: string | null;
  relation: TwinRelation;
  /** 0–100. */
  matchPercent: number;
  /** The parts of the match, each 0–100, or null when not supplied. */
  stylePercent: number | null;
  colourPercent: number | null;
  fitPercent: number | null;
  /** What the two wardrobes have in common, as short phrases. */
  traits: string[];
  /** The main way they differ, in a sentence. */
  difference: string | null;
  /** How many outfits they share with the user. */
  sharedOutfits: number;
  boards: TwinBoard[];
  looks: TwinLook[];
  take: TwinTake | null;
  createdAt: InstantString;
};

export type StyleTwinRow = {
  id: string;
  name: string;
  handle: string | null;
  relation: string;
  match_percent: number;
  style_percent: number | null;
  colour_percent: number | null;
  fit_percent: number | null;
  traits: string;
  difference: string | null;
  shared_outfits: number;
  boards: string;
  looks: string;
  take: string | null;
  created_at: string;
};

/** A folder the user sorts outfits into. */
export type Board = {
  id: string;
  name: string;
  /** How many outfits are in it. Counted, not stored. */
  outfitCount: number;
  /** Style twins it is shared with, by id. */
  sharedWith: string[];
  shareAccess: 'view' | 'add';
  /** Set when the board was saved from a twin rather than made here. */
  fromTwinId: string | null;
  /** What the twin's board held when it was saved. */
  fromSnapshot: TwinBoard | null;
  createdAt: InstantString;
};

export type BoardRow = {
  id: string;
  name: string;
  outfit_count: number;
  shared_with: string;
  share_access: string;
  from_twin_id: string | null;
  from_snapshot: string | null;
  created_at: string;
};

/**
 * One garment inside an outfit, reduced to what a thumbnail needs.
 *
 * Deliberately not the whole `Garment`: a list of eighteen outfits would
 * otherwise carry fifty full records, almost all of it unread.
 */
export type OutfitPiece = {
  id: string;
  name: string;
  type: GarmentTypeId;
  /** `#rrggbb`, or null when unknown. */
  primaryColor: string | null;
};

/** A saved combination of the user's own clothes. */
export type Outfit = {
  id: string;
  name: string;
  /** null when it sits in no board — including after a board is deleted. */
  boardId: string | null;
  boardName: string | null;
  pieces: OutfitPiece[];
  wornCount: number;
  lastWornAt: DayString | null;
  createdAt: InstantString;
  updatedAt: InstantString;
};

export type OutfitRow = {
  id: string;
  name: string;
  board_id: string | null;
  board_name: string | null;
  worn_count: number;
  last_worn_at: string | null;
  created_at: string;
  updated_at: string;
};

/** How the Outfits list is ordered. */
export type OutfitSort = 'recent' | 'mostWorn' | 'neverWorn';

export const OUTFIT_SORTS: readonly OutfitSort[] = ['recent', 'mostWorn', 'neverWorn'];

/** What the Outfits list is narrowed to. */
export type OutfitQuery = {
  /** Omitted means every board, including outfits in none. */
  boardId?: string;
  /** Matches the outfit's name, its board, or any piece in it. */
  search?: string;
  sort?: OutfitSort;
};

/**
 * What became of an outfit Genie suggested.
 *
 * `shown` is the resting state: offered, neither kept nor refused. The other
 * three are things the user did, and each is undoable — which is why "not for
 * me" is a state here rather than a deletion.
 */
export type OutfitState = 'shown' | 'saved' | 'worn' | 'notForMe';

export const OUTFIT_STATES: readonly OutfitState[] = ['shown', 'saved', 'worn', 'notForMe'];

/** One line of the History tab. */
export type OutfitHistoryEntry = {
  id: string;
  /** The saved outfit it refers to, when there still is one. */
  outfitId: string | null;
  name: string;
  /** What it was suggested for, e.g. "Coffee with friends". */
  context: string;
  state: OutfitState;
  happenedOn: DayString;
  pieces: OutfitPiece[];
  createdAt: InstantString;
};

export type OutfitHistoryRow = {
  id: string;
  outfit_id: string | null;
  name: string;
  context: string;
  state: string;
  happened_on: string;
  garment_ids: string;
  created_at: string;
};

/** Where a shop sells from. Drives the "Where" filter on the Shop tab. */
export type StoreKind = 'boutique' | 'market' | 'online';

export const STORE_KINDS: readonly StoreKind[] = ['boutique', 'market', 'online'];

/**
 * A piece a local store sells, scored against the user's wardrobe.
 *
 * Read-only in the app. `matchPercent` is the recommender's score — the Shop
 * tab explains how it is made up but never computes or edits it — and
 * `isSponsored` must be shown wherever the item is, because a paid placement
 * that looks like an organic match is the one thing the guidelines forbid
 * outright.
 */
export type ShopItem = {
  id: string;
  name: string;
  /** Picks the silhouette drawn in the thumbnail. */
  type: GarmentTypeId;
  /** Fill for that silhouette, `#rrggbb`, or null to draw it unfilled. */
  color: string | null;
  store: string;
  storeKind: StoreKind;
  city: string;
  /** Whole units of `currency`; the catalogue has no sub-unit prices. */
  price: number;
  /** ISO 4217, e.g. "ILS". */
  currency: string;
  /** 0–100. */
  matchPercent: number;
  /** How many new outfits this piece would make with what the user owns. */
  newOutfits: number;
  occasions: OccasionId[];
  isSponsored: boolean;
  createdAt: InstantString;
};

export type ShopItemRow = {
  id: string;
  name: string;
  type: string;
  color: string | null;
  store: string;
  store_kind: string;
  city: string;
  price: number;
  currency: string;
  match_percent: number;
  new_outfits: number;
  occasions: string;
  is_sponsored: number;
  created_at: string;
};

/** What the Shop tab's filter sheet narrows by. */
export type ShopQuery = {
  occasion?: OccasionId;
  /** Omitted means every kind of store. */
  storeKind?: StoreKind;
  minPrice?: number;
  maxPrice?: number;
};

/** How the Clothes tab is sorted. */
export type GarmentSort = 'recent' | 'name' | 'mostWorn' | 'notWornYet';

/** Filters the Clothes tab can apply at once. */
export type GarmentQuery = {
  search?: string;
  categories?: CategoryId[];
  seasons?: SeasonId[];
  /** Colour families, matched to each piece's nearest; see `colourFamilyOf`. */
  colours?: string[];
  favouritesOnly?: boolean;
  inLaundryOnly?: boolean;
  /** Pieces untouched for this many days or more. */
  notWornInDays?: number;
  sort?: GarmentSort;
};
