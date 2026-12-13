/**
 * Reads over the `plans` and `style_twins` tables.
 *
 * Both are filled by the seed script rather than typed into the app, so the
 * only writes here are the ones the user makes: fixing a plan to a chosen look,
 * and answering a style twin. Nobody outside this file writes SQL.
 */

import { nowInstant, today } from '@/lib/dates';
import { createId } from '@/lib/id';
import { getDatabase } from '../client';
import { rowToPlan, rowToStyleTwin } from '../mappers';
import type {
  Plan,
  PlanRow,
  StyleTwin,
  StyleTwinRow,
  TwinBoard,
  TwinLook,
  TwinRelation,
  TwinTake,
} from '../types';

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

/**
 * The user's style-twin friends, closest match first.
 *
 * Friends only: this backs the Genie card and the Profile tab, which show the
 * people the user is connected to, never strangers the service suggests.
 */
export async function listStyleTwins(limit = 8): Promise<StyleTwin[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<StyleTwinRow>(
    `SELECT * FROM style_twins WHERE relation = 'friend'
     ORDER BY match_percent DESC LIMIT ?;`,
    [limit],
  );
  return rows.map(rowToStyleTwin);
}

/**
 * Every twin the app knows about, closest match first, whatever the relation.
 * The Style twins page groups them itself.
 */
export async function listAllStyleTwins(): Promise<StyleTwin[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<StyleTwinRow>(
    `SELECT * FROM style_twins ORDER BY match_percent DESC;`,
  );
  return rows.map(rowToStyleTwin);
}

export async function getStyleTwin(id: string): Promise<StyleTwin | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<StyleTwinRow>(`SELECT * FROM style_twins WHERE id = ?;`, [
    id,
  ]);
  return row ? rowToStyleTwin(row) : null;
}

/**
 * Changes where the user stands with a twin: accepting a request, asking to
 * connect, or saying "not now".
 */
export async function setTwinRelation(id: string, relation: TwinRelation): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(`UPDATE style_twins SET relation = ? WHERE id = ?;`, [relation, id]);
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
  /** The phone calendar event it came from, for imports. */
  calendarEventId?: string | null;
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
        outfit_id, is_group, created_at, updated_at, calendar_event_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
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
      draft.calendarEventId ?? null,
    ],
  );

  return plan;
}

/** Which of these calendar events already became plans. */
export async function importedCalendarEventIds(eventIds: string[]): Promise<Set<string>> {
  if (eventIds.length === 0) return new Set();
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ calendar_event_id: string }>(
    `SELECT calendar_event_id FROM plans
      WHERE calendar_event_id IN (${eventIds.map(() => '?').join(', ')});`,
    eventIds,
  );
  return new Set(rows.map((row) => row.calendar_event_id));
}

/** What the seed script supplies to create a style twin. */
export type StyleTwinDraft = {
  name: string;
  matchPercent: number;
  handle?: string | null;
  relation?: TwinRelation;
  stylePercent?: number | null;
  colourPercent?: number | null;
  fitPercent?: number | null;
  traits?: string[];
  difference?: string | null;
  sharedOutfits?: number;
  boards?: TwinBoard[];
  looks?: TwinLook[];
  take?: TwinTake | null;
};

/** Clamped because the file is hand-edited and a match is a percentage. */
function percent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function optionalPercent(value: number | null | undefined): number | null {
  return typeof value === 'number' && !Number.isNaN(value) ? percent(value) : null;
}

/** Inserts a style twin and returns it as stored. */
export async function createStyleTwin(draft: StyleTwinDraft): Promise<StyleTwin> {
  const db = await getDatabase();
  const twin: StyleTwin = {
    id: createId('twn'),
    name: draft.name,
    handle: draft.handle ?? null,
    relation: draft.relation ?? 'friend',
    matchPercent: percent(draft.matchPercent),
    stylePercent: optionalPercent(draft.stylePercent),
    colourPercent: optionalPercent(draft.colourPercent),
    fitPercent: optionalPercent(draft.fitPercent),
    traits: draft.traits ?? [],
    difference: draft.difference ?? null,
    sharedOutfits: Math.max(0, Math.round(draft.sharedOutfits ?? 0)),
    boards: draft.boards ?? [],
    looks: draft.looks ?? [],
    take: draft.take ?? null,
    createdAt: nowInstant(),
  };

  await db.runAsync(
    `INSERT INTO style_twins
       (id, name, handle, relation, match_percent, style_percent, colour_percent,
        fit_percent, traits, difference, shared_outfits, boards, looks, take, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      twin.id,
      twin.name,
      twin.handle,
      twin.relation,
      twin.matchPercent,
      twin.stylePercent,
      twin.colourPercent,
      twin.fitPercent,
      JSON.stringify(twin.traits),
      twin.difference,
      twin.sharedOutfits,
      JSON.stringify(twin.boards),
      JSON.stringify(twin.looks),
      twin.take ? JSON.stringify(twin.take) : null,
      twin.createdAt,
    ],
  );

  return twin;
}

/**
 * Fills in the profile of a twin seeded before twins had one.
 *
 * Only touches a row whose handle is still empty, so it runs once per twin and
 * never overwrites a relation the user has since changed. Returns false when
 * there is no such row.
 */
export async function fillStyleTwinProfile(draft: StyleTwinDraft): Promise<boolean> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ id: string; handle: string | null }>(
    `SELECT id, handle FROM style_twins WHERE name = ? COLLATE NOCASE;`,
    [draft.name],
  );
  if (!existing) return false;

  // What the twin shares arrived after the profile did, so it is filled in
  // separately — into empty columns only, never over what is there.
  await db.runAsync(
    `UPDATE style_twins
        SET boards = ?, looks = ?, take = ?
      WHERE id = ? AND boards = '[]' AND looks = '[]' AND take IS NULL;`,
    [
      JSON.stringify(draft.boards ?? []),
      JSON.stringify(draft.looks ?? []),
      draft.take ? JSON.stringify(draft.take) : null,
      existing.id,
    ],
  );

  if (existing.handle !== null) return true;

  await db.runAsync(
    `UPDATE style_twins
        SET handle = ?, style_percent = ?, colour_percent = ?, fit_percent = ?,
            traits = ?, difference = ?, shared_outfits = ?
      WHERE id = ?;`,
    [
      draft.handle ?? null,
      optionalPercent(draft.stylePercent),
      optionalPercent(draft.colourPercent),
      optionalPercent(draft.fitPercent),
      JSON.stringify(draft.traits ?? []),
      draft.difference ?? null,
      Math.max(0, Math.round(draft.sharedOutfits ?? 0)),
      existing.id,
    ],
  );
  return true;
}
