/**
 * Everything the app does to the `garment_embeddings` table.
 *
 * A vector is stored as the raw bytes of a Float32Array. Every phone the app
 * runs on is little-endian, which is also what the embedder writes, so the
 * bytes go in and come out without a conversion step to get wrong.
 */

import { nowInstant } from '@/lib/dates';
import { getDatabase } from '../client';
import type { StoredEmbedding } from '../types';

export type { StoredEmbedding } from '../types';

type EmbeddingRow = {
  garment_id: string;
  model: string;
  vector: Uint8Array;
  created_at: string;
};

function toBytes(vector: Float32Array): Uint8Array {
  return new Uint8Array(vector.buffer, vector.byteOffset, vector.byteLength);
}

function toVector(bytes: Uint8Array): Float32Array {
  // Copied, because a Float32Array view needs a 4-byte-aligned offset and
  // the driver promises nothing about where a BLOB's bytes start.
  return new Float32Array(bytes.slice().buffer);
}

/** Writes (or replaces) a garment's vector. */
export async function saveGarmentEmbedding(
  garmentId: string,
  embedding: StoredEmbedding,
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT OR REPLACE INTO garment_embeddings (garment_id, model, vector, created_at)
     VALUES (?, ?, ?, ?);`,
    [garmentId, embedding.model, toBytes(embedding.vector), nowInstant()],
  );
}

/** A garment's vector from whichever model made it, for Undo snapshots. */
export async function getAnyGarmentEmbedding(garmentId: string): Promise<StoredEmbedding | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<EmbeddingRow>(
    'SELECT * FROM garment_embeddings WHERE garment_id = ?;',
    [garmentId],
  );
  return row ? { model: row.model, vector: toVector(row.vector) } : null;
}

/** One garment's vector, or null when it has none from this model. */
export async function getGarmentEmbedding(
  garmentId: string,
  model: string,
): Promise<StoredEmbedding | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<EmbeddingRow>(
    'SELECT * FROM garment_embeddings WHERE garment_id = ? AND model = ?;',
    [garmentId, model],
  );
  return row ? { model: row.model, vector: toVector(row.vector) } : null;
}

/**
 * Vectors for several garments at once, keyed by garment id. Garments with
 * no vector from `model` are simply absent from the map.
 */
export async function getGarmentEmbeddings(
  garmentIds: string[],
  model: string,
): Promise<Map<string, Float32Array>> {
  const found = new Map<string, Float32Array>();
  if (garmentIds.length === 0) return found;

  const db = await getDatabase();
  const rows = await db.getAllAsync<EmbeddingRow>(
    `SELECT * FROM garment_embeddings
     WHERE model = ? AND garment_id IN (${garmentIds.map(() => '?').join(', ')});`,
    [model, ...garmentIds],
  );
  for (const row of rows) found.set(row.garment_id, toVector(row.vector));
  return found;
}

/** How many garments have a vector from `model`, for the diagnostics page. */
export async function countGarmentEmbeddings(model: string): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM garment_embeddings WHERE model = ?;',
    [model],
  );
  return row?.count ?? 0;
}
