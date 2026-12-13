/**
 * Everything the app does to the `garments` table.
 *
 * Screens and stores call these functions; nobody else writes SQL. Every value
 * that comes from the user is passed as a bound parameter — the only strings
 * ever interpolated into a statement are from the whitelists in this file.
 */

import {
  CATEGORIES,
  SCALE_DEFAULT,
  type CategoryId,
  type SeasonId,
} from '@/constants/taxonomy';
import { dayOffset, nowInstant, today } from '@/lib/dates';
import { colourFamilyOf } from '@/lib/colour-family';
import { createId } from '@/lib/id';
import { getDatabase } from '../client';
import { getAnyGarmentEmbedding, saveGarmentEmbedding } from './embeddings';
import { garmentToColumns, rowToGarment, rowToWearEntry } from '../mappers';
import type {
  DayString,
  Garment,
  GarmentDraft,
  GarmentPatch,
  GarmentQuery,
  GarmentRow,
  GarmentSort,
  StoredEmbedding,
  WearEntry,
  WearEntryRow,
} from '../types';

/** Column order used by every INSERT, so the two lists cannot drift apart. */
const COLUMNS = [
  'id',
  'name',
  'category',
  'type',
  'primary_color',
  'secondary_color',
  'material',
  'pattern',
  'fit',
  'seasons',
  'parts',
  'tags',
  'notes',
  'formality',
  'warmth',
  'image_uri',
  'is_favourite',
  'in_laundry',
  'laundry_back_on',
  'worn_count',
  'last_worn_at',
  'created_at',
  'updated_at',
] as const;

/**
 * Sort options, as a whitelist.
 *
 * ORDER BY cannot be parameterised, so these fragments are interpolated. They
 * are constants in this file and a `GarmentSort` can only be one of the keys —
 * no user input ever reaches the statement.
 */
const ORDER_BY: Record<GarmentSort, string> = {
  recent: 'created_at DESC',
  name: 'name COLLATE NOCASE ASC',
  mostWorn: 'worn_count DESC, name COLLATE NOCASE ASC',
  notWornYet: 'worn_count ASC, created_at DESC',
};

/** Escapes the LIKE wildcards so a search for "50%" finds a literal "50%". */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Builds the WHERE clause and its bound parameters from a query. */
function buildWhere(query: GarmentQuery): { sql: string; params: (string | number)[] } {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (query.search?.trim()) {
    const like = `%${escapeLike(query.search.trim())}%`;
    clauses.push(
      "(name LIKE ? ESCAPE '\\' OR tags LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\')",
    );
    params.push(like, like, like);
  }

  if (query.categories?.length) {
    clauses.push(`category IN (${query.categories.map(() => '?').join(', ')})`);
    params.push(...query.categories);
  }

  if (query.seasons?.length) {
    // Seasons live in a JSON array column, so match the quoted token.
    clauses.push(`(${query.seasons.map(() => 'seasons LIKE ?').join(' OR ')})`);
    params.push(...query.seasons.map((season) => `%"${season}"%`));
  }

  if (query.favouritesOnly) clauses.push('is_favourite = 1');
  if (query.inLaundryOnly) clauses.push('in_laundry = 1');

  if (query.notWornInDays !== undefined) {
    // Day strings are fixed-width, so a string comparison is a date comparison.
    clauses.push('(last_worn_at IS NULL OR last_worn_at <= ?)');
    params.push(dayOffset(-query.notWornInDays));
  }

  return {
    sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

/** Reads garments, filtered and sorted. Defaults to newest first. */
export async function listGarments(query: GarmentQuery = {}): Promise<Garment[]> {
  const db = await getDatabase();
  const { sql: where, params } = buildWhere(query);
  const orderBy = ORDER_BY[query.sort ?? 'recent'];

  const rows = await db.getAllAsync<GarmentRow>(
    `SELECT * FROM garments ${where} ORDER BY ${orderBy};`,
    params,
  );
  // Colour is matched to the nearest named colour, which SQL cannot do, so it
  // narrows the rows here. A wardrobe is small enough that this is free.
  if (query.colours?.length) {
    const wanted = query.colours;
    return rows
      .map(rowToGarment)
      .filter((garment) => wanted.includes(colourFamilyOf(garment.primaryColor) ?? ''));
  }

  return rows.map(rowToGarment);
}

export async function getGarment(id: string): Promise<Garment | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<GarmentRow>('SELECT * FROM garments WHERE id = ?;', [id]);
  return row ? rowToGarment(row) : null;
}

/** Fills a draft out into a complete record. */
function materialize(draft: GarmentDraft): Garment {
  const timestamp = nowInstant();

  return {
    id: createId('grm'),
    name: draft.name.trim(),
    category: draft.category,
    type: draft.type,
    primaryColor: draft.primaryColor ?? null,
    secondaryColor: draft.secondaryColor ?? null,
    material: draft.material ?? null,
    pattern: draft.pattern ?? null,
    fit: draft.fit ?? null,
    seasons: draft.seasons ?? [],
    parts: draft.parts ?? [],
    tags: draft.tags ?? [],
    notes: draft.notes ?? null,
    formality: draft.formality ?? SCALE_DEFAULT,
    warmth: draft.warmth ?? SCALE_DEFAULT,
    imageUri: draft.imageUri ?? null,
    isFavourite: draft.isFavourite ?? false,
    inLaundry: false,
    laundryBackOn: null,
    wornCount: 0,
    lastWornAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export async function createGarment(draft: GarmentDraft): Promise<Garment> {
  const garment = materialize(draft);
  await insert(garment);
  if (draft.embedding) await saveGarmentEmbedding(garment.id, draft.embedding);
  return garment;
}

async function insert(garment: Garment): Promise<void> {
  const db = await getDatabase();
  const columns = garmentToColumns(garment);
  const placeholders = COLUMNS.map(() => '?').join(', ');

  await db.runAsync(
    `INSERT INTO garments (${COLUMNS.join(', ')}) VALUES (${placeholders});`,
    COLUMNS.map((column) => columns[column]),
  );
}

/**
 * Applies a partial edit.
 *
 * Reads the current row first so the write is a whole, validated record rather
 * than a hand-built SET list — simpler to reason about, and `updated_at` can
 * never be forgotten.
 *
 * @throws if the garment no longer exists
 */
export async function updateGarment(id: string, patch: GarmentPatch): Promise<Garment> {
  const existing = await getGarment(id);
  if (!existing) {
    throw new Error(`Cannot update garment ${id}: it no longer exists.`);
  }

  const updated: Garment = { ...existing, ...patch, id, updatedAt: nowInstant() };
  const db = await getDatabase();
  const columns = garmentToColumns(updated);
  const assignable = COLUMNS.filter((column) => column !== 'id' && column !== 'created_at');

  await db.runAsync(
    `UPDATE garments SET ${assignable.map((column) => `${column} = ?`).join(', ')} WHERE id = ?;`,
    [...assignable.map((column) => columns[column]), id],
  );

  return updated;
}

/**
 * Everything needed to put a deleted garment back.
 *
 * Deleting cascades to `wear_log`, so Undo has to restore both — otherwise the
 * piece returns having apparently never been worn.
 */
export type GarmentSnapshot = {
  garment: Garment;
  wearEntries: WearEntry[];
  /** Its CLIP vector, which the cascade also removes. */
  embedding: StoredEmbedding | null;
};

/**
 * Deletes a garment and returns what it took with it.
 *
 * The guidelines require Undo on every delete, so the caller keeps this
 * snapshot for the lifetime of the toast and hands it to {@link restoreGarment}.
 */
export async function deleteGarment(id: string): Promise<GarmentSnapshot | null> {
  const garment = await getGarment(id);
  if (!garment) return null;

  const db = await getDatabase();
  const wearRows = await db.getAllAsync<WearEntryRow>(
    'SELECT * FROM wear_log WHERE garment_id = ?;',
    [id],
  );

  const embedding = await getAnyGarmentEmbedding(id);

  await db.runAsync('DELETE FROM garments WHERE id = ?;', [id]);

  return { garment, wearEntries: wearRows.map(rowToWearEntry), embedding };
}

/** Puts a deleted garment and its wear history back, for Undo. */
export async function restoreGarment(snapshot: GarmentSnapshot): Promise<Garment> {
  const db = await getDatabase();

  await insert(snapshot.garment);

  for (const entry of snapshot.wearEntries) {
    await db.runAsync(
      'INSERT INTO wear_log (id, garment_id, worn_on, created_at) VALUES (?, ?, ?, ?);',
      [entry.id, entry.garmentId, entry.wornOn, entry.createdAt],
    );
  }

  if (snapshot.embedding) await saveGarmentEmbedding(snapshot.garment.id, snapshot.embedding);

  return snapshot.garment;
}

/** Deletes several at once, returning snapshots so the batch can be undone. */
export async function deleteGarments(ids: string[]): Promise<GarmentSnapshot[]> {
  const snapshots: GarmentSnapshot[] = [];
  for (const id of ids) {
    const snapshot = await deleteGarment(id);
    if (snapshot) snapshots.push(snapshot);
  }
  return snapshots;
}

/**
 * Records that a piece was worn.
 *
 * Writes the log row and the denormalised counters together, so the Clothes
 * tab can sort by wear count without joining.
 */
export async function markWorn(id: string, day: DayString = today()): Promise<void> {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO wear_log (id, garment_id, worn_on, created_at) VALUES (?, ?, ?, ?);',
      [createId('wear'), id, day, nowInstant()],
    );
    await db.runAsync(
      `UPDATE garments
         SET worn_count = worn_count + 1,
             last_worn_at = MAX(COALESCE(last_worn_at, ''), ?),
             updated_at = ?
       WHERE id = ?;`,
      [day, nowInstant(), id],
    );
  });
}

/** Puts a piece in or out of the wash. */
export async function setLaundry(
  id: string,
  inLaundry: boolean,
  backOn: DayString | null = null,
): Promise<Garment> {
  return updateGarment(id, { inLaundry, laundryBackOn: inLaundry ? backOn : null });
}

export async function setFavourite(id: string, isFavourite: boolean): Promise<Garment> {
  return updateGarment(id, { isFavourite });
}

export async function countGarments(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM garments;');
  return row?.total ?? 0;
}

/** The numbers behind the Dashboard and the Profile counters. */
export type WardrobeStats = {
  total: number;
  byCategory: Record<CategoryId, number>;
  /** The category worn most, by total wears. Null when nothing is worn yet. */
  mostWornCategory: { category: CategoryId; wears: number } | null;
  /** Mean wears per piece, to one decimal. 0 for an empty wardrobe. */
  averageWears: number;
  wornThisWeek: number;
};

/**
 * Calculates the wardrobe statistics in SQL rather than in JavaScript, so the
 * work stays proportional to the answer and not to the size of the wardrobe.
 */
export async function getWardrobeStats(): Promise<WardrobeStats> {
  const db = await getDatabase();

  const totals = await db.getFirstAsync<{ total: number; wears: number }>(
    'SELECT COUNT(*) AS total, COALESCE(SUM(worn_count), 0) AS wears FROM garments;',
  );
  const total = totals?.total ?? 0;
  const totalWears = totals?.wears ?? 0;

  const perCategory = await db.getAllAsync<{ category: string; pieces: number; wears: number }>(
    `SELECT category, COUNT(*) AS pieces, COALESCE(SUM(worn_count), 0) AS wears
       FROM garments
      GROUP BY category
      ORDER BY wears DESC;`,
  );

  const byCategory = Object.fromEntries(
    CATEGORIES.map((category) => [category, 0]),
  ) as Record<CategoryId, number>;

  for (const row of perCategory) {
    if ((CATEGORIES as readonly string[]).includes(row.category)) {
      byCategory[row.category as CategoryId] = row.pieces;
    }
  }

  const top = perCategory.find(
    (row) => row.wears > 0 && (CATEGORIES as readonly string[]).includes(row.category),
  );

  const weekStart = dayOffset(-6); // today plus the six days before it
  const thisWeek = await db.getFirstAsync<{ worn: number }>(
    'SELECT COUNT(DISTINCT garment_id) AS worn FROM wear_log WHERE worn_on >= ?;',
    [weekStart],
  );

  return {
    total,
    byCategory,
    mostWornCategory: top ? { category: top.category as CategoryId, wears: top.wears } : null,
    averageWears: total === 0 ? 0 : Math.round((totalWears / total) * 10) / 10,
    wornThisWeek: thisWeek?.worn ?? 0,
  };
}

/** Distinct seasons in use, for building filter chips that are never empty. */
export async function listUsedSeasons(): Promise<SeasonId[]> {
  const garments = await listGarments();
  const seen = new Set<SeasonId>();
  for (const garment of garments) {
    for (const season of garment.seasons) seen.add(season);
  }
  return [...seen];
}
