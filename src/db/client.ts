/**
 * The SQLite connection and its migration runner.
 *
 * One connection for the whole app, created lazily and cached. Everything that
 * touches the database goes through `getDatabase()`, so there is exactly one
 * place where the file name, the pragmas and the migration state live.
 */

import * as SQLite from 'expo-sqlite';

import { MIGRATIONS, TARGET_SCHEMA_VERSION } from './migrations';

export const DATABASE_NAME = 'wardrobegenie.db';

/**
 * Cached as a *promise*, not a resolved database.
 *
 * Two screens mounting at once both call `getDatabase()` before either
 * finishes opening; caching the promise means they await the same open instead
 * of racing to create two connections and run migrations twice.
 */
let connection: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  connection ??= open();
  return connection;
}

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

  // WAL gives much better read concurrency; foreign keys are off by default in
  // SQLite, and without them `ON DELETE CASCADE` on wear_log is ignored.
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  await migrate(db);
  return db;
}

/** The schema version currently on disk. A fresh file reports 0. */
async function readVersion(db: SQLite.SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  return row?.user_version ?? 0;
}

/**
 * Applies every migration newer than the file's version.
 *
 * Each migration runs in its own transaction, so a failure halfway through
 * migration 3 leaves the database on version 2 rather than in a half-built
 * state. `user_version` cannot be parameterised, hence the inline number —
 * it comes from this module's own constants, never from user input.
 */
export async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const current = await readVersion(db);

  if (current > TARGET_SCHEMA_VERSION) {
    throw new Error(
      `Database is at schema version ${current} but this build only knows ${TARGET_SCHEMA_VERSION}. ` +
        'Install a newer build, or clear app data to start over.',
    );
  }

  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;

    await db.withTransactionAsync(async () => {
      for (const statement of migration.statements) {
        await db.execAsync(statement);
      }
    });

    await db.execAsync(`PRAGMA user_version = ${migration.version};`);
  }
}

/**
 * Deletes every row while keeping the schema.
 *
 * Used by Settings › History & data › "Delete my data", and by the seed script
 * when it is asked to start from a clean wardrobe.
 */
export async function clearAllData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM wear_log;');
    await db.execAsync('DELETE FROM garments;');
  });
}

/**
 * Closes the connection and forgets it.
 *
 * Only needed by tests and by the seed script, which runs outside the app's
 * lifecycle; screens should never call this.
 */
export async function closeDatabase(): Promise<void> {
  if (!connection) return;
  const db = await connection;
  connection = null;
  await db.closeAsync();
}
