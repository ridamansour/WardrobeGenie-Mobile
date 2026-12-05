/**
 * Reads over the `plans` and `style_twins` tables.
 *
 * Both are filled by the seed script rather than typed into the app, so the
 * only operations here are reads and the one write the Genie tab needs: fixing
 * a plan to a chosen look. Nobody outside this file writes SQL.
 */

import { nowInstant, today } from '@/lib/dates';
import { createId } from '@/lib/id';
import { getDatabase } from '../client';
import { rowToPlan, rowToStyleTwin } from '../mappers';
import type { Plan, PlanRow, StyleTwin, StyleTwinRow } from '../types';

/**
 * Plans on or after today, soonest first.
 *
 * Past plans are deliberately excluded: "Coming up" is about what the user
 * still has to dress for, and a finished day only adds noise.
 */
export async function listUpcomingPlans(limit = 6): Promise<Plan[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PlanRow>(
    `SELECT * FROM plans WHERE planned_on >= ? ORDER BY planned_on ASC LIMIT ?;`,
    [today(), limit],
  );
  return rows.map(rowToPlan);
}

/** One plan by id, or null when it has been deleted. */
export async function getPlan(id: string): Promise<Plan | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<PlanRow>(`SELECT * FROM plans WHERE id = ?;`, [id]);
  return row ? rowToPlan(row) : null;
}

/**
 * Records which look the user settled on for a plan, by name.
 *
 * Passing null clears it, which is how "unplan this day" works. The outfit
 * link is cleared too: a name typed in and a saved outfit are two answers to
 * the same question, and keeping both would make the plan ambiguous.
 */
export async function setPlanOutfit(id: string, outfitName: string | null): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE plans SET outfit_name = ?, outfit_id = NULL, updated_at = ? WHERE id = ?;`,
    [outfitName, nowInstant(), id],
  );
}

/**
 * Settles a plan with a saved outfit.
 *
 * The outfit's name is copied into `outfit_name` as well, so a screen showing
 * the plan needs no join, and the plan still reads correctly if the outfit is
 * later removed from Saved. Passing null clears both.
 */
export async function setPlanOutfitId(id: string, outfitId: string | null): Promise<void> {
  const db = await getDatabase();

  if (outfitId === null) {
    await db.runAsync(
      `UPDATE plans SET outfit_id = NULL, outfit_name = NULL, updated_at = ? WHERE id = ?;`,
      [nowInstant(), id],
    );
    return;
  }

  await db.runAsync(
    `UPDATE plans
        SET outfit_id = ?,
            outfit_name = (SELECT name FROM outfits WHERE id = ?),
            updated_at = ?
      WHERE id = ?;`,
    [outfitId, outfitId, nowInstant(), id],
  );
}

/** Deletes a plan. Used by the "x" on an event the user added themself. */
export async function deletePlan(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`DELETE FROM plans WHERE id = ?;`, [id]);
}

/** Style twins, closest match first. */
export async function listStyleTwins(limit = 8): Promise<StyleTwin[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<StyleTwinRow>(
    `SELECT * FROM style_twins ORDER BY match_percent DESC LIMIT ?;`,
    [limit],
  );
  return rows.map(rowToStyleTwin);
}

/** How many plans exist. Used to decide whether seeding has already run. */
export async function countPlans(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM plans;`);
  return row?.n ?? 0;
}

/** What the seed script supplies to create a plan. */
export type PlanDraft = {
  title: string;
  subtitle?: string | null;
  occasion?: Plan['occasion'];
  styleIntent?: Plan['styleIntent'];
  plannedOn: string;
  outfitName?: string | null;
  outfitId?: string | null;
  isGroup?: boolean;
};

/** Inserts a plan and returns it as stored. */
export async function createPlan(draft: PlanDraft): Promise<Plan> {
  const db = await getDatabase();
  const now = nowInstant();
  const plan: Plan = {
    id: createId('pln'),
    title: draft.title,
    subtitle: draft.subtitle ?? null,
    occasion: draft.occasion ?? null,
    styleIntent: draft.styleIntent ?? null,
    plannedOn: draft.plannedOn,
    outfitName: draft.outfitName ?? null,
    outfitId: draft.outfitId ?? null,
    isGroup: draft.isGroup === true,
    createdAt: now,
    updatedAt: now,
  };

  await db.runAsync(
    `INSERT INTO plans
       (id, title, subtitle, occasion, style_intent, planned_on, outfit_name,
        outfit_id, is_group, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      plan.id,
      plan.title,
      plan.subtitle,
      plan.occasion,
      plan.styleIntent,
      plan.plannedOn,
      plan.outfitName,
      plan.outfitId,
      plan.isGroup ? 1 : 0,
      plan.createdAt,
      plan.updatedAt,
    ],
  );

  return plan;
}

/** Inserts a style twin and returns it as stored. */
export async function createStyleTwin(draft: {
  name: string;
  matchPercent: number;
}): Promise<StyleTwin> {
  const db = await getDatabase();
  const twin: StyleTwin = {
    id: createId('twn'),
    name: draft.name,
    // Clamped because the file is hand-edited and a match is a percentage.
    matchPercent: Math.min(100, Math.max(0, Math.round(draft.matchPercent))),
    createdAt: nowInstant(),
  };

  await db.runAsync(
    `INSERT INTO style_twins (id, name, match_percent, created_at) VALUES (?, ?, ?, ?);`,
    [twin.id, twin.name, twin.matchPercent, twin.createdAt],
  );

  return twin;
}
