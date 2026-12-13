/**
 * Reads over the `shop_items` table.
 *
 * The catalogue belongs to the service, so there is no update and no delete
 * here: the app reads it, and the seed script fills it. Nobody outside this
 * file writes SQL.
 */

import { OCCASIONS, type OccasionId } from '@/constants/taxonomy';
import { nowInstant } from '@/lib/dates';
import { createId } from '@/lib/id';
import { getDatabase } from '../client';
import { rowToShopItem } from '../mappers';
import type { ShopItem, ShopItemRow, ShopQuery, StoreKind } from '../types';

/**
 * Catalogue pieces matching a filter, best match first.
 *
 * Ordered by score rather than by insertion, because the ranking is the
 * promise the tab's own explainer makes: style, then new outfits, then the
 * occasion. A sponsored piece can only rank higher among equals — it never
 * jumps a better match — so the sort needs no special case for it.
 *
 * The occasion filter uses a LIKE over the JSON column. The catalogue is a few
 * dozen rows, so an index would cost more than it saves.
 */
export async function listShopItems(query: ShopQuery = {}): Promise<ShopItem[]> {
  const db = await getDatabase();

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (query.occasion) {
    where.push(`occasions LIKE ?`);
    params.push(`%"${query.occasion}"%`);
  }
  if (query.storeKind) {
    where.push(`store_kind = ?`);
    params.push(query.storeKind);
  }
  if (typeof query.minPrice === 'number') {
    where.push(`price >= ?`);
    params.push(query.minPrice);
  }
  if (typeof query.maxPrice === 'number') {
    where.push(`price <= ?`);
    params.push(query.maxPrice);
  }

  const rows = await db.getAllAsync<ShopItemRow>(
    `SELECT * FROM shop_items
     ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY match_percent DESC, price ASC;`,
    params,
  );

  return rows.map(rowToShopItem);
}

/** One catalogue piece, or null when it is no longer in the catalogue. */
export async function getShopItem(id: string): Promise<ShopItem | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ShopItemRow>(`SELECT * FROM shop_items WHERE id = ?;`, [id]);
  return row ? rowToShopItem(row) : null;
}

/** How many catalogue rows exist. Used to decide whether seeding has run. */
export async function countShopItems(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM shop_items;`);
  return row?.n ?? 0;
}

/** What the seed script supplies to create a catalogue row. */
export type ShopItemDraft = {
  name: string;
  type: ShopItem['type'];
  color?: string | null;
  store: string;
  storeKind: StoreKind;
  city: string;
  price: number;
  currency?: string;
  matchPercent: number;
  newOutfits?: number;
  occasions?: OccasionId[];
  isSponsored?: boolean;
};

/** Inserts a catalogue row and returns it as stored. */
export async function createShopItem(draft: ShopItemDraft): Promise<ShopItem> {
  const db = await getDatabase();

  const item: ShopItem = {
    id: createId('shp'),
    name: draft.name,
    type: draft.type,
    color: draft.color ?? null,
    store: draft.store,
    storeKind: draft.storeKind,
    city: draft.city,
    price: Math.max(0, Math.round(draft.price)),
    currency: draft.currency ?? 'ILS',
    // Clamped because the file is hand-edited and a match is a percentage.
    matchPercent: Math.min(100, Math.max(0, Math.round(draft.matchPercent))),
    newOutfits: Math.max(0, Math.round(draft.newOutfits ?? 0)),
    occasions: (draft.occasions ?? []).filter((id) => OCCASIONS.includes(id)),
    isSponsored: draft.isSponsored === true,
    createdAt: nowInstant(),
  };

  await db.runAsync(
    `INSERT INTO shop_items
       (id, name, type, color, store, store_kind, city, price, currency,
        match_percent, new_outfits, occasions, is_sponsored, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      item.id,
      item.name,
      item.type,
      item.color,
      item.store,
      item.storeKind,
      item.city,
      item.price,
      item.currency,
      item.matchPercent,
      item.newOutfits,
      JSON.stringify(item.occasions),
      item.isSponsored ? 1 : 0,
      item.createdAt,
    ],
  );

  return item;
}
