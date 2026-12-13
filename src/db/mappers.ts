/**
 * Conversion between SQLite rows and app models.
 *
 * The only module that knows SQLite has no booleans and no arrays. Keeping the
 * knowledge here means a schema change touches one file, and repositories stay
 * readable.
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
} from '@/constants/taxonomy';
import type {
  Board,
  BoardRow,
  Garment,
  GarmentRow,
  OutfitHistoryEntry,
  OutfitHistoryRow,
  OutfitState,
  Plan,
  PlanRow,
  ShopItem,
  ShopItemRow,
  StoreKind,
  StyleTwin,
  StyleTwinRow,
  TwinBoard,
  TwinLook,
  TwinRelation,
  TwinTake,
  WearEntry,
  WearEntryRow,
} from './types';
import { TWIN_RELATIONS } from './types';
import { GARMENT_FITS } from '@/constants/taxonomy';

/**
 * Reads a JSON array column.
 *
 * Returns an empty array rather than throwing: one malformed row should cost
 * the user that row's tags, not crash the Clothes tab.
 */
function parseList<T extends string>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed.filter((v) => typeof v === 'string') as T[]) : [];
  } catch {
    return [];
  }
}

/** Reads a JSON column that holds an object or array, falling back on error. */
function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function serializeList(values: readonly string[] | undefined): string {
  return JSON.stringify(values ?? []);
}

/** SQLite stores booleans as 0/1. */
function toBool(value: number): boolean {
  return value === 1;
}

function fromBool(value: boolean | undefined): number {
  return value ? 1 : 0;
}

export function rowToGarment(row: GarmentRow): Garment {
  return {
    id: row.id,
    name: row.name,
    category: row.category as CategoryId,
    type: row.type as GarmentTypeId,
    primaryColor: row.primary_color,
    secondaryColor: row.secondary_color,
    material: row.material as MaterialId | null,
    pattern: row.pattern as PatternId | null,
    fit: GARMENT_FITS.includes(row.fit as GarmentFitId) ? (row.fit as GarmentFitId) : null,
    seasons: parseList<SeasonId>(row.seasons),
    parts: parseList<GarmentPartId>(row.parts),
    tags: parseList(row.tags),
    notes: row.notes,
    formality: row.formality,
    warmth: row.warmth,
    imageUri: row.image_uri,
    isFavourite: toBool(row.is_favourite),
    inLaundry: toBool(row.in_laundry),
    laundryBackOn: row.laundry_back_on,
    wornCount: row.worn_count,
    lastWornAt: row.last_worn_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** A full garment as column-name → value, for INSERT and UPDATE. */
export function garmentToColumns(garment: Garment): Record<string, string | number | null> {
  return {
    id: garment.id,
    name: garment.name,
    category: garment.category,
    type: garment.type,
    primary_color: garment.primaryColor,
    secondary_color: garment.secondaryColor,
    material: garment.material,
    pattern: garment.pattern,
    fit: garment.fit,
    seasons: serializeList(garment.seasons),
    parts: serializeList(garment.parts),
    tags: serializeList(garment.tags),
    notes: garment.notes,
    formality: garment.formality,
    warmth: garment.warmth,
    image_uri: garment.imageUri,
    is_favourite: fromBool(garment.isFavourite),
    in_laundry: fromBool(garment.inLaundry),
    laundry_back_on: garment.laundryBackOn,
    worn_count: garment.wornCount,
    last_worn_at: garment.lastWornAt,
    created_at: garment.createdAt,
    updated_at: garment.updatedAt,
  };
}

export function rowToWearEntry(row: WearEntryRow): WearEntry {
  return {
    id: row.id,
    garmentId: row.garment_id,
    wornOn: row.worn_on,
    createdAt: row.created_at,
  };
}

/** A `plans` row as the app uses it. */
export function rowToPlan(row: PlanRow): Plan {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    occasion: (row.occasion as Plan['occasion']) ?? null,
    styleIntent: (row.style_intent as Plan['styleIntent']) ?? null,
    plannedOn: row.planned_on,
    outfitName: row.outfit_name,
    outfitId: row.outfit_id,
    isGroup: row.is_group === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** A `style_twins` row as the app uses it. */
export function rowToStyleTwin(row: StyleTwinRow): StyleTwin {
  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    // An unknown relation is read as a suggestion: the least that can be
    // assumed about someone is that they were offered, not that they agreed.
    relation: TWIN_RELATIONS.includes(row.relation as TwinRelation)
      ? (row.relation as TwinRelation)
      : 'suggested',
    matchPercent: row.match_percent,
    stylePercent: row.style_percent,
    colourPercent: row.colour_percent,
    fitPercent: row.fit_percent,
    traits: parseList<string>(row.traits),
    difference: row.difference,
    sharedOutfits: row.shared_outfits ?? 0,
    boards: parseJson<TwinBoard[]>(row.boards, []),
    looks: parseJson<TwinLook[]>(row.looks, []),
    take: parseJson<TwinTake | null>(row.take, null),
    createdAt: row.created_at,
  };
}

/** A `shop_items` row as the app uses it. */
export function rowToShopItem(row: ShopItemRow): ShopItem {
  return {
    id: row.id,
    name: row.name,
    type: row.type as GarmentTypeId,
    color: row.color,
    store: row.store,
    storeKind: row.store_kind as StoreKind,
    city: row.city,
    price: row.price,
    currency: row.currency,
    matchPercent: row.match_percent,
    newOutfits: row.new_outfits,
    occasions: parseList<OccasionId>(row.occasions),
    isSponsored: row.is_sponsored === 1,
    createdAt: row.created_at,
  };
}

/** A `boards` row, with the count the list query adds to it. */
export function rowToBoard(row: BoardRow): Board {
  return {
    id: row.id,
    name: row.name,
    outfitCount: row.outfit_count,
    sharedWith: parseList<string>(row.shared_with),
    shareAccess: row.share_access === 'add' ? 'add' : 'view',
    fromTwinId: row.from_twin_id,
    fromSnapshot: parseJson<TwinBoard | null>(row.from_snapshot, null),
    createdAt: row.created_at,
  };
}

/**
 * An `outfit_history` row as the app uses it.
 *
 * Pieces are filled in by the caller, which has them from one join rather
 * than a query per row.
 */
export function rowToOutfitHistory(
  row: OutfitHistoryRow,
  pieces: OutfitHistoryEntry['pieces'],
): OutfitHistoryEntry {
  return {
    id: row.id,
    outfitId: row.outfit_id,
    name: row.name,
    context: row.context,
    // An unknown state means a row written by a newer version. "shown" is the
    // neutral reading: offered, nothing done about it.
    state: (row.state as OutfitState) ?? 'shown',
    happenedOn: row.happened_on,
    pieces,
    createdAt: row.created_at,
  };
}
