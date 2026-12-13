/**
 * Reads and writes over `outfits`, `outfit_items`, `boards` and
 * `outfit_history`.
 *
 * The one rule that shapes this file: an outfit's pieces are always fetched in
 * a second query over the whole page of outfits, never one query per outfit.
 * Eighteen outfits would otherwise be nineteen round trips, and the list is
 * rebuilt on every sort, filter and keystroke.
 *
 * Nobody outside this file writes SQL.
 */

import type { GarmentTypeId } from '@/constants/taxonomy';
import { nowInstant, today } from '@/lib/dates';
import { createId } from '@/lib/id';
import { getDatabase } from '../client';
import { rowToBoard, rowToGarment, rowToOutfitHistory } from '../mappers';
import type {
  Board,
  BoardRow,
  Garment,
  GarmentRow,
  Outfit,
  OutfitHistoryEntry,
  OutfitHistoryRow,
  OutfitPiece,
  OutfitQuery,
  OutfitRow,
  OutfitState,
  TwinBoard,
} from '../types';

/** A piece row, tagged with the outfit it belongs to. */
type PieceRow = {
  outfit_id: string;
  garment_id: string;
  name: string;
  type: string;
  primary_color: string | null;
};

/**
 * The pieces of several outfits at once, grouped by outfit.
 *
 * Returns a map so the caller can attach them in one pass. An outfit with no
 * pieces is simply absent from the map, which reads as an empty list.
 */
export async function piecesFor(outfitIds: string[]): Promise<Map<string, OutfitPiece[]>> {
  const grouped = new Map<string, OutfitPiece[]>();
  if (outfitIds.length === 0) return grouped;

  const db = await getDatabase();
  const placeholders = outfitIds.map(() => '?').join(', ');

  const rows = await db.getAllAsync<PieceRow>(
    `SELECT oi.outfit_id, oi.garment_id, g.name, g.type, g.primary_color
       FROM outfit_items oi
       JOIN garments g ON g.id = oi.garment_id
      WHERE oi.outfit_id IN (${placeholders})
      ORDER BY oi.position ASC;`,
    outfitIds,
  );

  for (const row of rows) {
    // Shaped as a subset of `Garment` on purpose, so the same thumbnail
    // component can draw a piece of an outfit and a garment from the wardrobe
    // without an adapter between them.
    const piece: OutfitPiece = {
      id: row.garment_id,
      name: row.name,
      type: row.type as GarmentTypeId,
      primaryColor: row.primary_color,
    };
    const existing = grouped.get(row.outfit_id);
    if (existing) existing.push(piece);
    else grouped.set(row.outfit_id, [piece]);
  }

  return grouped;
}

/** Turns an outfit row plus its pieces into the app's shape. */
function toOutfit(row: OutfitRow, pieces: OutfitPiece[]): Outfit {
  return {
    id: row.id,
    name: row.name,
    boardId: row.board_id,
    boardName: row.board_name,
    pieces,
    wornCount: row.worn_count,
    lastWornAt: row.last_worn_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Saved outfits matching a query.
 *
 * A search looks at the outfit's name, its board and the names of its pieces,
 * which is why it goes through a subquery rather than a plain LIKE: typing
 * "olive" should find the outfit built around the olive shirt even though the
 * word appears nowhere in its name.
 */
export async function listOutfits(query: OutfitQuery = {}): Promise<Outfit[]> {
  const db = await getDatabase();

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (query.boardId) {
    where.push(`o.board_id = ?`);
    params.push(query.boardId);
  }

  const search = query.search?.trim();
  if (search) {
    where.push(
      `(o.name LIKE ? COLLATE NOCASE
        OR IFNULL(b.name, '') LIKE ? COLLATE NOCASE
        OR EXISTS (
             SELECT 1 FROM outfit_items oi
               JOIN garments g ON g.id = oi.garment_id
              WHERE oi.outfit_id = o.id AND g.name LIKE ? COLLATE NOCASE
           ))`,
    );
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  // "Never worn" is a filter as well as an order: a list of unworn outfits
  // sorted by how often they were worn would be a column of zeroes.
  if (query.sort === 'neverWorn') where.push(`o.worn_count = 0`);

  const order =
    query.sort === 'mostWorn'
      ? `o.worn_count DESC, o.updated_at DESC`
      : // Both "recent" and "never worn" read newest first.
        `o.updated_at DESC`;

  const rows = await db.getAllAsync<OutfitRow>(
    `SELECT o.*, b.name AS board_name
       FROM outfits o
       LEFT JOIN boards b ON b.id = o.board_id
      ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY ${order};`,
    params,
  );

  const pieces = await piecesFor(rows.map((row) => row.id));
  return rows.map((row) => toOutfit(row, pieces.get(row.id) ?? []));
}

/** One outfit by id, or null when it has been removed. */
export async function getOutfit(id: string): Promise<Outfit | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<OutfitRow>(
    `SELECT o.*, b.name AS board_name
       FROM outfits o
       LEFT JOIN boards b ON b.id = o.board_id
      WHERE o.id = ?;`,
    [id],
  );
  if (!row) return null;

  const pieces = await piecesFor([row.id]);
  return toOutfit(row, pieces.get(row.id) ?? []);
}

/**
 * The id of the saved outfit with this name, if there is one.
 *
 * Only for the seed script, which refers to outfits by name because a file a
 * person edits cannot contain generated ids.
 */
/**
 * The outfit's pieces as whole garments, in the order they were put together.
 *
 * `listOutfits` returns the four fields a thumbnail needs; the detail screen
 * needs the rest — how often each piece has been worn, whether it is in the
 * wash and when it comes back — so it reads the garment rows themselves. One
 * query, not one per piece.
 */
export async function listOutfitGarments(outfitId: string): Promise<Garment[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<GarmentRow>(
    `SELECT g.* FROM outfit_items oi
       JOIN garments g ON g.id = oi.garment_id
      WHERE oi.outfit_id = ?
      ORDER BY oi.position ASC;`,
    [outfitId],
  );
  return rows.map(rowToGarment);
}

export async function findOutfitIdByName(name: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM outfits WHERE name = ? COLLATE NOCASE LIMIT 1;`,
    [name.trim()],
  );
  return row?.id ?? null;
}

/** How many outfits are saved. Used to decide whether seeding has run. */
export async function countOutfits(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM outfits;`);
  return row?.n ?? 0;
}

/** Boards, with their outfit counts, oldest first so the order is stable. */
export async function listBoards(): Promise<Board[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<BoardRow>(
    `SELECT b.id, b.name, b.created_at, b.shared_with, b.share_access,
            b.from_twin_id, b.from_snapshot,
            (SELECT COUNT(*) FROM outfits o WHERE o.board_id = b.id) AS outfit_count
       FROM boards b
      ORDER BY b.created_at ASC;`,
  );
  return rows.map(rowToBoard);
}

/**
 * Creates a board.
 *
 * Returns null when the name is already taken, rather than throwing: a
 * duplicate name is something the user typed, not a fault, and the sheet needs
 * to say so in words.
 */
export async function createBoard(name: string): Promise<Board | null> {
  const db = await getDatabase();
  const trimmed = name.trim();
  if (trimmed.length === 0) return null;

  const clash = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM boards WHERE name = ? COLLATE NOCASE;`,
    [trimmed],
  );
  if (clash) return null;

  const board: Board = {
    id: createId('brd'),
    name: trimmed,
    outfitCount: 0,
    sharedWith: [],
    shareAccess: 'view',
    fromTwinId: null,
    fromSnapshot: null,
    createdAt: nowInstant(),
  };

  await db.runAsync(`INSERT INTO boards (id, name, created_at) VALUES (?, ?, ?);`, [
    board.id,
    board.name,
    board.createdAt,
  ]);

  return board;
}

/**
 * Shares a board with some style twins, or stops sharing it with an empty
 * list. They see its outfits, never the rest of the wardrobe.
 */
export async function shareBoard(
  id: string,
  twinIds: string[],
  access: Board['shareAccess'],
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE boards SET shared_with = ?, share_access = ? WHERE id = ?;`, [
    JSON.stringify(twinIds),
    access,
    id,
  ]);
}

/**
 * Keeps a twin's shared board among the user's boards. Named after the twin
 * so it cannot be mistaken for one of the user's own, and a second save of
 * the same board does nothing.
 */
export async function saveTwinBoard(
  twinId: string,
  twinName: string,
  board: TwinBoard,
): Promise<Board | null> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM boards WHERE from_twin_id = ? AND json_extract(from_snapshot, '$.id') = ?;`,
    [twinId, board.id],
  );
  if (existing) return null;

  const saved: Board = {
    id: createId('brd'),
    name: `${twinName} · ${board.name}`,
    outfitCount: 0,
    sharedWith: [],
    shareAccess: 'view',
    fromTwinId: twinId,
    fromSnapshot: board,
    createdAt: nowInstant(),
  };
  await db.runAsync(
    `INSERT INTO boards (id, name, created_at, from_twin_id, from_snapshot) VALUES (?, ?, ?, ?, ?);`,
    [saved.id, saved.name, saved.createdAt, twinId, JSON.stringify(board)],
  );
  return saved;
}

/** Removes a saved twin board, found by the twin and their board's id. */
export async function unsaveTwinBoard(twinId: string, twinBoardId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `DELETE FROM boards WHERE from_twin_id = ? AND json_extract(from_snapshot, '$.id') = ?;`,
    [twinId, twinBoardId],
  );
}

/** Renames a board. Returns false when the new name is taken. */
export async function renameBoard(id: string, name: string): Promise<boolean> {
  const db = await getDatabase();
  const trimmed = name.trim();
  if (trimmed.length === 0) return false;

  const clash = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM boards WHERE name = ? COLLATE NOCASE AND id <> ?;`,
    [trimmed, id],
  );
  if (clash) return false;

  await db.runAsync(`UPDATE boards SET name = ? WHERE id = ?;`, [trimmed, id]);
  return true;
}

/** The outfits on a board, so deleting it can be undone. */
export async function listOutfitIdsOnBoard(boardId: string): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM outfits WHERE board_id = ?;`,
    [boardId],
  );
  return rows.map((row) => row.id);
}

/**
 * Deletes a board.
 *
 * Its outfits are kept: the foreign key clears their `board_id`, so they fall
 * back into "All saved" marked as being in no board. Nothing about the user's
 * clothes is touched.
 */
export async function deleteBoard(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM boards WHERE id = ?;`, [id]);
}

/** What a caller supplies to save an outfit. */
export type OutfitDraft = {
  name: string;
  boardId?: string | null;
  /** Garment ids, in the order they should be drawn. */
  garmentIds: string[];
  wornCount?: number;
  lastWornAt?: string | null;
};

/** Saves an outfit and returns it as stored. */
export async function createOutfit(draft: OutfitDraft): Promise<Outfit> {
  const db = await getDatabase();
  const now = nowInstant();
  const id = createId('oft');

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO outfits
         (id, name, board_id, worn_count, last_worn_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        draft.name.trim(),
        draft.boardId ?? null,
        Math.max(0, Math.round(draft.wornCount ?? 0)),
        draft.lastWornAt ?? null,
        now,
        now,
      ],
    );

    for (const [position, garmentId] of draft.garmentIds.entries()) {
      await db.runAsync(
        `INSERT OR IGNORE INTO outfit_items (outfit_id, garment_id, position)
         VALUES (?, ?, ?);`,
        [id, garmentId, position],
      );
    }
  });

  // Read it back rather than assembling it here, so the returned outfit has
  // the board name and the pieces exactly as a later read would.
  const saved = await getOutfit(id);
  if (!saved) throw new Error('The outfit could not be saved.');
  return saved;
}

/** Moves an outfit to another board, or out of all of them with null. */
export async function moveOutfit(id: string, boardId: string | null): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE outfits SET board_id = ?, updated_at = ? WHERE id = ?;`, [
    boardId,
    nowInstant(),
    id,
  ]);
}

/** Renames an outfit. */
export async function renameOutfit(id: string, name: string): Promise<void> {
  const db = await getDatabase();
  const trimmed = name.trim();
  if (trimmed.length === 0) return;
  await db.runAsync(`UPDATE outfits SET name = ?, updated_at = ? WHERE id = ?;`, [
    trimmed,
    nowInstant(),
    id,
  ]);
}

/**
 * Removes an outfit from Saved.
 *
 * Its history rows survive — the foreign key clears their `outfit_id` and
 * leaves the name they were written with, which is what lets the History tab
 * still show "you wore this on the 25th" after the outfit is gone.
 */
export async function removeOutfit(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM outfits WHERE id = ?;`, [id]);
}

/**
 * Records that an outfit was worn on a day, and logs it.
 *
 * Both halves happen together: a wear count that moved without a history row
 * would leave the History tab disagreeing with the Outfits list.
 */
/**
 * @param logHistory false when the caller already has a history row for this
 *   wearing — a suggestion on the Results screen moves its own "shown" row to
 *   "worn" rather than leaving two rows for one decision.
 */
export async function markOutfitWorn(
  id: string,
  day: string = today(),
  logHistory = true,
): Promise<void> {
  const db = await getDatabase();
  const now = nowInstant();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE outfits
          SET worn_count = worn_count + 1, last_worn_at = ?, updated_at = ?
        WHERE id = ?;`,
      [day, now, id],
    );

    const outfit = await db.getFirstAsync<{ name: string; board_name: string | null }>(
      `SELECT o.name, b.name AS board_name
         FROM outfits o LEFT JOIN boards b ON b.id = o.board_id
        WHERE o.id = ?;`,
      [id],
    );
    if (!outfit || !logHistory) return;

    await db.runAsync(
      `INSERT INTO outfit_history
         (id, outfit_id, name, context, state, happened_on, created_at)
       VALUES (?, ?, ?, ?, 'worn', ?, ?);`,
      [createId('hst'), id, outfit.name, outfit.board_name ?? '', day, now],
    );
  });
}

/**
 * History, newest first, optionally narrowed to one state.
 *
 * Pieces come from the outfit a row still points at. A row whose outfit has
 * been removed keeps its name and shows no thumbnails, which is honest: the
 * combination no longer exists to draw.
 */
export async function listOutfitHistory(
  state?: OutfitState,
): Promise<OutfitHistoryEntry[]> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<OutfitHistoryRow>(
    `SELECT * FROM outfit_history
      ${state ? 'WHERE state = ?' : ''}
      ORDER BY happened_on DESC, created_at DESC;`,
    state ? [state] : [],
  );

  const outfitIds = rows
    .map((row) => row.outfit_id)
    .filter((id): id is string => id !== null);

  const pieces = await piecesFor([...new Set(outfitIds)]);

  // Rows with no saved outfit draw from the garments they remember.
  const loose = rows
    .filter((row) => row.outfit_id === null)
    .flatMap((row) => parseIds(row.garment_ids));
  const garmentPieces = await piecesForGarments([...new Set(loose)]);

  return rows.map((row) =>
    rowToOutfitHistory(
      row,
      row.outfit_id
        ? (pieces.get(row.outfit_id) ?? [])
        : parseIds(row.garment_ids)
            .map((id) => garmentPieces.get(id))
            .filter((piece): piece is OutfitPiece => piece !== undefined),
    ),
  );
}

function parseIds(json: string | null | undefined): string[] {
  try {
    const value: unknown = JSON.parse(json ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** Thumbnail fields for garments by id; deleted garments are simply absent. */
async function piecesForGarments(ids: string[]): Promise<Map<string, OutfitPiece>> {
  const found = new Map<string, OutfitPiece>();
  if (ids.length === 0) return found;
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ id: string; name: string; type: string; primary_color: string | null }>(
    `SELECT id, name, type, primary_color FROM garments WHERE id IN (${ids.map(() => '?').join(', ')});`,
    ids,
  );
  for (const row of rows) {
    found.set(row.id, {
      id: row.id,
      name: row.name,
      type: row.type as OutfitPiece['type'],
      primaryColor: row.primary_color,
    });
  }
  return found;
}

/** How many history rows exist. Used to decide whether seeding has run. */
export async function countOutfitHistory(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM outfit_history;`,
  );
  return row?.n ?? 0;
}

/** Changes what became of a suggestion — the undo behind "not for me". */
export async function setOutfitHistoryState(
  id: string,
  state: OutfitState,
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE outfit_history SET state = ? WHERE id = ?;`, [state, id]);
}

/** What the seed script supplies to create a history row. */
export type OutfitHistoryDraft = {
  outfitId?: string | null;
  name: string;
  context: string;
  state: OutfitState;
  happenedOn: string;
  /** The pieces, for a row that may never point at a saved outfit. */
  garmentIds?: string[];
};

/** Inserts a history row and returns its id. */
export async function createOutfitHistory(draft: OutfitHistoryDraft): Promise<string> {
  const db = await getDatabase();
  const id = createId('hst');
  await db.runAsync(
    `INSERT INTO outfit_history
       (id, outfit_id, name, context, state, happened_on, created_at, garment_ids)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      draft.outfitId ?? null,
      draft.name,
      draft.context,
      draft.state,
      draft.happenedOn,
      nowInstant(),
      JSON.stringify(draft.garmentIds ?? []),
    ],
  );
  return id;
}

/**
 * Moves a suggestion along: saved, worn, not for me — or back to shown for
 * Undo. `outfitId` is what it was saved as, or null to unlink it.
 */
export async function updateOutfitHistory(
  id: string,
  change: { state: OutfitState; outfitId: string | null },
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE outfit_history SET state = ?, outfit_id = ? WHERE id = ?;`, [
    change.state,
    change.outfitId,
    id,
  ]);
}

/** Removes every history row. Saved outfits are untouched. */
export async function clearOutfitHistory(): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(`DELETE FROM outfit_history;`);
  return result.changes;
}

/**
 * Removes history from before a day, for the "keep history for" setting.
 * Returns how many rows went.
 */
export async function pruneOutfitHistory(beforeDay: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(`DELETE FROM outfit_history WHERE happened_on < ?;`, [
    beforeDay,
  ]);
  return result.changes;
}

/** How many suggestions were shown, saved and worn on or after a day. */
export async function historyCountsSince(day: string): Promise<Record<OutfitState, number>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ state: string; n: number }>(
    `SELECT state, COUNT(*) AS n FROM outfit_history WHERE happened_on >= ? GROUP BY state;`,
    [day],
  );
  const counts: Record<OutfitState, number> = { shown: 0, saved: 0, worn: 0, notForMe: 0 };
  for (const row of rows) {
    if (row.state in counts) counts[row.state as OutfitState] = row.n;
  }
  return counts;
}
