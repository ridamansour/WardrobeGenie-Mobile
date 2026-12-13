/**
 * Loads the demo wardrobe from `src/data/seed.json` into SQLite.
 *
 * Why a file and a script rather than a screen: nothing about a person is
 * written into the UI, so the demo profile and the demo clothes are data,
 * edited with `node scripts/seed.mjs` and read here. The app itself never
 * writes to that file.
 *
 * Runs only when `EXPO_PUBLIC_SEED_ON_FIRST_RUN=1` and the wardrobe is empty,
 * so a real user is never handed clothes they do not own, and seeding twice
 * cannot double the wardrobe.
 *
 * Every id in the file is checked against the taxonomy before it is inserted.
 * The file is hand-edited, and the types in `src/constants/taxonomy.ts` cannot
 * reach it, so this is the only place that can catch a typo — a bad value is
 * dropped with a warning rather than written into the database.
 */

import {
  ALL_TYPES,
  CATEGORIES,
  CATEGORY_OF_TYPE,
  GARMENT_PARTS,
  MATERIALS,
  OCCASIONS,
  PATTERNS,
  SCALE_MAX,
  SCALE_MIN,
  SEASONS,
  STYLE_INTENTS,
  type CategoryId,
  type GarmentPartId,
  type GarmentTypeId,
  type MaterialId,
  type OccasionId,
  type PatternId,
  type SeasonId,
  type StyleIntentId,
} from '@/constants/taxonomy';
import {
  countGarments,
  createGarment,
  listGarments,
  markWorn,
} from '@/db/repositories/garments';
import {
  countOutfitHistory,
  countOutfits,
  createBoard,
  createOutfit,
  createOutfitHistory,
  findOutfitIdByName,
} from '@/db/repositories/outfits';
import { wasDataDeleted } from '@/lib/data-deleted';
import {
  countPlans,
  createPlan,
  createStyleTwin,
  fillStyleTwinProfile,
} from '@/db/repositories/plans';
import { countShopItems, createShopItem } from '@/db/repositories/shop';
import type {
  GarmentDraft,
  OutfitState,
  StoreKind,
  TwinBoard,
  TwinLook,
  TwinRelation,
  TwinTake,
} from '@/db/types';
import { OUTFIT_STATES, STORE_KINDS, TWIN_RELATIONS } from '@/db/types';
import { dayOffset } from '@/lib/dates';
import seed from '@/data/seed.json';

/**
 * The profile the app falls back to when nobody is signed in.
 *
 * The widening cast is deliberate. TypeScript types an imported JSON field by
 * the value that happens to be in the file, so a `displayName` of `null`
 * would be typed `null` and any string check on it would be dead code. The
 * file is hand-edited, so its real type is the wider one written here.
 */
export function seedProfile(): { displayName: string | null } {
  const profile = seed.profile as { displayName?: string | null };
  const name = profile.displayName;
  return { displayName: typeof name === 'string' && name.length > 0 ? name : null };
}

/** Whether this build should seed itself on first run. */
export function shouldSeedOnFirstRun(): boolean {
  return process.env.EXPO_PUBLIC_SEED_ON_FIRST_RUN === '1';
}

/** Keeps only the members of `allowed`, quietly dropping anything else. */
function onlyValid<T extends string>(values: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(values)) return [];
  return values.filter((value): value is T => allowed.includes(value as T));
}

function clampScale(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(value)));
}

type SeedGarment = (typeof seed.garments)[number];

/**
 * Turns one entry of the file into a draft, or null when it is unusable.
 *
 * A name, a known category and a type that actually belongs to that category
 * are required; everything else has a sensible default.
 */
function toDraft(entry: SeedGarment, index: number): GarmentDraft | null {
  const where = `seed.json garment ${index} (${String(entry.name ?? 'unnamed')})`;

  if (typeof entry.name !== 'string' || entry.name.trim().length === 0) {
    console.warn(`${where}: skipped, it has no name.`);
    return null;
  }
  if (!CATEGORIES.includes(entry.category as CategoryId)) {
    console.warn(`${where}: skipped, "${entry.category}" is not a category.`);
    return null;
  }
  if (!ALL_TYPES.includes(entry.type as GarmentTypeId)) {
    console.warn(`${where}: skipped, "${entry.type}" is not a type.`);
    return null;
  }

  const category = entry.category as CategoryId;
  const type = entry.type as GarmentTypeId;

  if (CATEGORY_OF_TYPE[type] !== category) {
    console.warn(`${where}: skipped, "${type}" does not belong to "${category}".`);
    return null;
  }

  const material = entry.material as MaterialId | undefined;
  const pattern = entry.pattern as PatternId | undefined;

  return {
    name: entry.name.trim(),
    category,
    type,
    primaryColor: typeof entry.primaryColor === 'string' ? entry.primaryColor : null,
    secondaryColor:
      'secondaryColor' in entry && typeof entry.secondaryColor === 'string'
        ? entry.secondaryColor
        : null,
    material: material && MATERIALS.includes(material) ? material : null,
    pattern: pattern && PATTERNS.includes(pattern) ? pattern : null,
    seasons: onlyValid<SeasonId>(entry.seasons, SEASONS),
    parts: onlyValid<GarmentPartId>(entry.parts, GARMENT_PARTS),
    tags: Array.isArray(entry.tags) ? entry.tags.filter((tag) => typeof tag === 'string') : [],
    notes: 'notes' in entry && typeof entry.notes === 'string' ? entry.notes : null,
    formality: clampScale(entry.formality, 50),
    warmth: clampScale(entry.warmth, 50),
    isFavourite: 'isFavourite' in entry ? entry.isFavourite === true : false,
  };
}

/**
 * Seeds the wardrobe if it is empty.
 *
 * @returns how many garments were inserted; 0 means it did nothing.
 */
export async function seedIfEmpty(): Promise<number> {
  if (!shouldSeedOnFirstRun()) return 0;
  // Someone who deleted their data meant it; an empty wardrobe is no longer a
  // first run.
  if (await wasDataDeleted()) return 0;

  // Each kind of seed data guards itself, so a wardrobe seeded before outfits
  // existed still gets its outfits when the app is updated, and nothing can
  // double up.
  //
  // The order is a dependency order, not a preference: outfits are made of
  // garments, and a plan may be settled with an outfit. Only the shop stands
  // alone, so it goes last.
  const inserted = await seedWardrobe();
  await seedBoardsAndOutfits();
  await seedPlans();
  await seedStyleTwins();
  await seedShopCatalogue();

  return inserted;
}

/** Seeds the garments, if there are none. Returns how many were inserted. */
async function seedWardrobe(): Promise<number> {
  if ((await countGarments()) > 0) return 0;

  let inserted = 0;

  for (const [index, entry] of seed.garments.entries()) {
    const draft = toDraft(entry, index);
    if (!draft) continue;

    const garment = await createGarment(draft);
    inserted += 1;

    // Offsets, not dates, so "worn this week" is true of the week it is
    // seeded in rather than whenever the file was written.
    const offsets = Array.isArray(entry.wornDaysAgo) ? entry.wornDaysAgo : [];
    for (const daysAgo of offsets) {
      if (typeof daysAgo !== 'number' || daysAgo < 0) continue;
      await markWorn(garment.id, dayOffset(-daysAgo));
    }
  }

  return inserted;
}

/**
 * Seeds the boards, the outfits and the suggestion history, if there are none.
 *
 * Outfits name their pieces instead of listing ids, because a file a person
 * edits cannot hold generated ids. The names are resolved against the wardrobe
 * here: an outfit naming a garment that is not there is skipped with a warning
 * rather than saved with a hole in it, since an outfit missing a piece is not
 * an outfit.
 */
async function seedBoardsAndOutfits(): Promise<void> {
  if ((await countOutfits()) > 0) return;

  // Resolved once. One lookup per piece would be forty queries for ten
  // outfits, and the wardrobe is small enough to hold in a map.
  const garments = await listGarments({ sort: 'name' });
  const idByName = new Map(garments.map((g) => [g.name.toLowerCase(), g.id]));

  const boardIdByName = new Map<string, string>();
  const boards = Array.isArray(seed.boards) ? seed.boards : [];
  for (const name of boards) {
    if (typeof name !== 'string' || name.trim().length === 0) continue;
    const board = await createBoard(name);
    if (board) boardIdByName.set(board.name.toLowerCase(), board.id);
  }

  const outfits = Array.isArray(seed.outfits) ? seed.outfits : [];
  for (const [index, entry] of outfits.entries()) {
    const where = `seed.json outfit ${index} (${String(entry.name ?? 'unnamed')})`;

    if (typeof entry.name !== 'string' || entry.name.trim().length === 0) {
      console.warn(`${where}: skipped, it has no name.`);
      continue;
    }

    const pieceNames = Array.isArray(entry.pieces) ? entry.pieces : [];
    const garmentIds: string[] = [];
    let missing: string | null = null;

    for (const pieceName of pieceNames) {
      const id =
        typeof pieceName === 'string' ? idByName.get(pieceName.toLowerCase()) : undefined;
      if (!id) {
        missing = String(pieceName);
        break;
      }
      garmentIds.push(id);
    }

    if (missing !== null) {
      console.warn(`${where}: skipped, there is no garment called "${missing}".`);
      continue;
    }
    if (garmentIds.length === 0) {
      console.warn(`${where}: skipped, it lists no pieces.`);
      continue;
    }

    const boardName = typeof entry.board === 'string' ? entry.board.toLowerCase() : '';
    const lastWornDaysAgo = entry.lastWornDaysAgo;

    await createOutfit({
      name: entry.name.trim(),
      boardId: boardIdByName.get(boardName) ?? null,
      garmentIds,
      wornCount: typeof entry.wornCount === 'number' ? entry.wornCount : 0,
      // Offsets, not dates, so "last worn" stays plausible whenever the app is
      // first opened rather than drifting with the file's age.
      lastWornAt:
        typeof lastWornDaysAgo === 'number' ? dayOffset(-lastWornDaysAgo) : null,
    });
  }

  await seedOutfitHistory();
}

/** Seeds the suggestion log, if it is empty. */
async function seedOutfitHistory(): Promise<void> {
  if ((await countOutfitHistory()) > 0) return;

  const rows = Array.isArray(seed.outfitHistory) ? seed.outfitHistory : [];

  for (const [index, entry] of rows.entries()) {
    const where = `seed.json outfitHistory ${index} (${String(entry.name ?? 'unnamed')})`;

    if (typeof entry.name !== 'string' || entry.name.trim().length === 0) {
      console.warn(`${where}: skipped, it has no name.`);
      continue;
    }
    if (typeof entry.daysAgo !== 'number' || entry.daysAgo < 0) {
      console.warn(`${where}: skipped, "daysAgo" must be a number of days.`);
      continue;
    }

    const state = entry.state as OutfitState | undefined;
    if (state == null || !OUTFIT_STATES.includes(state)) {
      console.warn(`${where}: skipped, "${entry.state}" is not an outcome.`);
      continue;
    }

    // A row may name a saved outfit or none at all. Naming one that is not
    // there is not an error: most suggestions were never saved.
    const outfitId =
      typeof entry.outfit === 'string' ? await findOutfitIdByName(entry.outfit) : null;

    await createOutfitHistory({
      outfitId,
      name: entry.name.trim(),
      context: typeof entry.context === 'string' ? entry.context : '',
      state,
      happenedOn: dayOffset(-entry.daysAgo),
    });
  }
}

/**
 * Seeds the demo plans, if there are none.
 *
 * Kept separate from the wardrobe so that a wardrobe added by hand still gets
 * the demo plans, and so that re-running the script cannot duplicate them.
 *
 * Dates are stored as offsets from today, not as fixed days: "Coming up" has
 * to still be coming up whenever the app is first opened.
 */
async function seedPlans(): Promise<void> {
  if ((await countPlans()) > 0) return;

  const plans = Array.isArray(seed.plans) ? seed.plans : [];
  for (const [index, entry] of plans.entries()) {
    const where = `seed.json plan ${index} (${String(entry.title ?? 'untitled')})`;

    if (typeof entry.title !== 'string' || entry.title.trim().length === 0) {
      console.warn(`${where}: skipped, it has no title.`);
      continue;
    }
    if (typeof entry.daysFromNow !== 'number') {
      console.warn(`${where}: skipped, "daysFromNow" must be a number.`);
      continue;
    }

    const occasion = entry.occasion as OccasionId | null | undefined;
    const styleIntent = entry.styleIntent as StyleIntentId | null | undefined;

    if (occasion != null && !OCCASIONS.includes(occasion)) {
      console.warn(`${where}: "${occasion}" is not an occasion; left unset.`);
    }
    if (styleIntent != null && !STYLE_INTENTS.includes(styleIntent)) {
      console.warn(`${where}: "${styleIntent}" is not a style; left unset.`);
    }

    const outfitName = typeof entry.outfitName === 'string' ? entry.outfitName : null;

    await createPlan({
      title: entry.title.trim(),
      subtitle: typeof entry.subtitle === 'string' ? entry.subtitle : null,
      occasion: occasion != null && OCCASIONS.includes(occasion) ? occasion : null,
      styleIntent:
        styleIntent != null && STYLE_INTENTS.includes(styleIntent) ? styleIntent : null,
      plannedOn: dayOffset(entry.daysFromNow),
      outfitName,
      // A plan settled on a look that is also saved gets the link, so the
      // Outfits tab can draw its pieces instead of only its name. A name that
      // matches nothing saved is kept as a name — which is a real state: the
      // user may have decided on something they never saved.
      outfitId: outfitName ? await findOutfitIdByName(outfitName) : null,
      isGroup: entry.isGroup === true,
    });
  }
}

/** One entry of `styleTwins` in the seed file, read as loosely as it is written. */
type SeedTwin = {
  name?: unknown;
  matchPercent?: unknown;
  handle?: unknown;
  relation?: unknown;
  stylePercent?: unknown;
  colourPercent?: unknown;
  fitPercent?: unknown;
  traits?: unknown;
  difference?: unknown;
  sharedOutfits?: unknown;
  boards?: unknown;
  looks?: unknown;
  take?: unknown;
};

const num = (value: unknown): number | null =>
  typeof value === 'number' && !Number.isNaN(value) ? value : null;
const str = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

/**
 * Seeds the style twins, matching on name.
 *
 * Unlike the other seeders this one runs every time rather than only into an
 * empty table: twins seeded before they had profiles get their profile filled
 * in, and twins added to the file since get inserted. Neither step can undo
 * an answer the user has given — see `fillStyleTwinProfile`.
 */
async function seedStyleTwins(): Promise<void> {
  const twins = (Array.isArray(seed.styleTwins) ? seed.styleTwins : []) as SeedTwin[];

  for (const [index, entry] of twins.entries()) {
    const name = str(entry.name);
    if (!name) {
      console.warn(`seed.json styleTwin ${index}: skipped, it has no name.`);
      continue;
    }

    const draft = {
      name,
      matchPercent: num(entry.matchPercent) ?? 0,
      handle: str(entry.handle),
      relation: TWIN_RELATIONS.includes(entry.relation as TwinRelation)
        ? (entry.relation as TwinRelation)
        : 'friend',
      stylePercent: num(entry.stylePercent),
      colourPercent: num(entry.colourPercent),
      fitPercent: num(entry.fitPercent),
      traits: Array.isArray(entry.traits)
        ? entry.traits.filter((trait): trait is string => typeof trait === 'string')
        : [],
      difference: str(entry.difference),
      sharedOutfits: num(entry.sharedOutfits) ?? 0,
      // Shapes checked loosely: the file is hand-edited, and a malformed
      // board should cost the profile that section, not the whole twin.
      boards: Array.isArray(entry.boards) ? (entry.boards as TwinBoard[]) : [],
      looks: Array.isArray(entry.looks) ? (entry.looks as TwinLook[]) : [],
      take:
        typeof entry.take === 'object' && entry.take !== null ? (entry.take as TwinTake) : null,
    };

    if (!(await fillStyleTwinProfile(draft))) await createStyleTwin(draft);
  }
}

/**
 * Seeds the demo shop catalogue, if there is none.
 *
 * The catalogue is not the user's data — it stands in for what the
 * recommendation service would return — but it is seeded the same way so the
 * Shop tab reads real rows and its filters do real work.
 */
async function seedShopCatalogue(): Promise<void> {
  if ((await countShopItems()) > 0) return;

  const items = Array.isArray(seed.shopItems) ? seed.shopItems : [];

  for (const [index, entry] of items.entries()) {
    const where = `seed.json shopItem ${index} (${String(entry.name ?? 'unnamed')})`;

    if (typeof entry.name !== 'string' || entry.name.trim().length === 0) {
      console.warn(`${where}: skipped, it has no name.`);
      continue;
    }
    if (!ALL_TYPES.includes(entry.type as GarmentTypeId)) {
      console.warn(`${where}: skipped, "${entry.type}" is not a type.`);
      continue;
    }
    if (!STORE_KINDS.includes(entry.storeKind as StoreKind)) {
      console.warn(`${where}: skipped, "${entry.storeKind}" is not a kind of store.`);
      continue;
    }
    if (typeof entry.price !== 'number' || entry.price < 0) {
      console.warn(`${where}: skipped, "price" must be a number.`);
      continue;
    }

    const occasions = onlyValid<OccasionId>(entry.occasions, OCCASIONS);
    if (Array.isArray(entry.occasions) && occasions.length !== entry.occasions.length) {
      console.warn(`${where}: some occasions are not in the taxonomy and were dropped.`);
    }

    await createShopItem({
      name: entry.name.trim(),
      type: entry.type as GarmentTypeId,
      color: typeof entry.color === 'string' ? entry.color : null,
      store: typeof entry.store === 'string' ? entry.store : '',
      storeKind: entry.storeKind as StoreKind,
      city: typeof entry.city === 'string' ? entry.city : '',
      price: entry.price,
      currency: typeof entry.currency === 'string' ? entry.currency : 'ILS',
      matchPercent: typeof entry.matchPercent === 'number' ? entry.matchPercent : 0,
      newOutfits: typeof entry.newOutfits === 'number' ? entry.newOutfits : 0,
      occasions,
      isSponsored: entry.isSponsored === true,
    });
  }
}
