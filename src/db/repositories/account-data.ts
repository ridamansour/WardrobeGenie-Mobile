/**
 * Everything the user has put into the app, as one export — and the reverse,
 * removing all of it.
 *
 * These are the two operations Settings › History & data promises, and they
 * live together so that what "all my data" means is written down once: a
 * table added later must be added to the one list both read.
 *
 * The shop catalogue is not here. It is the service's listing, not the user's
 * data, and deleting it would only empty the Shop tab.
 */

import { getDatabase } from '../client';

/**
 * The user's tables, children before parents, so deleting in this order never
 * trips a foreign key even where a cascade is not declared.
 */
const USER_TABLES = [
  'outfit_items',
  'outfit_history',
  'outfits',
  'boards',
  'plans',
  'wear_log',
  'garment_embeddings',
  'garments',
  'style_twins',
] as const;

export type DataExport = {
  app: 'WardrobeGenie';
  exportedAt: string;
  tables: Record<(typeof USER_TABLES)[number], unknown[]>;
};

/** Every row of every user table, as stored. Photos are not included. */
export async function exportAllData(): Promise<DataExport> {
  const db = await getDatabase();
  const tables = {} as DataExport['tables'];
  for (const table of USER_TABLES) {
    // Vectors are derived from the photos, which are not exported either, and
    // a BLOB has no JSON form; the export says which pieces had one.
    const columns = table === 'garment_embeddings' ? 'garment_id, model, created_at' : '*';
    tables[table] = await db.getAllAsync(`SELECT ${columns} FROM ${table};`);
  }
  return { app: 'WardrobeGenie', exportedAt: new Date().toISOString(), tables };
}

/** Photo files the wardrobe points at, so they can be removed too. */
export async function listPhotoUris(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ image_uri: string }>(
    `SELECT image_uri FROM garments WHERE image_uri IS NOT NULL;`,
  );
  return rows.map((row) => row.image_uri);
}

/** Empties every user table, in one transaction. */
export async function deleteAllData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (const table of USER_TABLES) {
      await db.runAsync(`DELETE FROM ${table};`);
    }
  });
}
