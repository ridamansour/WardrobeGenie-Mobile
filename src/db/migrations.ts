/**
 * Schema migrations, applied in order and tracked by SQLite's own
 * `PRAGMA user_version`.
 *
 * Rules for changing this file:
 *   - never edit a migration that has shipped; add a new one
 *   - each entry's `version` must equal its index + 1
 *   - migrations run inside a transaction, so a failure leaves the old schema
 *
 * Lists (`seasons`, `parts`, `tags`) are stored as JSON text rather than in
 * join tables. A wardrobe is a few hundred rows at most and these fields are
 * only ever read whole, so the simpler schema wins; the one cost is that
 * filtering by season uses a LIKE over the JSON, which is fine at this size.
 */

export type Migration = {
  version: number;
  name: string;
  statements: string[];
};

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'create garments and wear log',
    statements: [
      `CREATE TABLE IF NOT EXISTS garments (
        id              TEXT    PRIMARY KEY NOT NULL,
        name            TEXT    NOT NULL,
        category        TEXT    NOT NULL,
        type            TEXT    NOT NULL,
        primary_color   TEXT,
        secondary_color TEXT,
        material        TEXT,
        pattern         TEXT,
        seasons         TEXT    NOT NULL DEFAULT '[]',
        parts           TEXT    NOT NULL DEFAULT '[]',
        tags            TEXT    NOT NULL DEFAULT '[]',
        notes           TEXT,
        formality       INTEGER NOT NULL DEFAULT 50,
        warmth          INTEGER NOT NULL DEFAULT 50,
        image_uri       TEXT,
        is_favourite    INTEGER NOT NULL DEFAULT 0,
        in_laundry      INTEGER NOT NULL DEFAULT 0,
        laundry_back_on TEXT,
        worn_count      INTEGER NOT NULL DEFAULT 0,
        last_worn_at    TEXT,
        created_at      TEXT    NOT NULL,
        updated_at      TEXT    NOT NULL
      );`,

      `CREATE INDEX IF NOT EXISTS idx_garments_category ON garments (category);`,
      `CREATE INDEX IF NOT EXISTS idx_garments_favourite ON garments (is_favourite);`,
      `CREATE INDEX IF NOT EXISTS idx_garments_last_worn ON garments (last_worn_at);`,

      // A row per wearing. The Dashboard's "worn this week" needs dates, which
      // the running total on `garments` cannot provide.
      `CREATE TABLE IF NOT EXISTS wear_log (
        id         TEXT NOT NULL PRIMARY KEY,
        garment_id TEXT NOT NULL,
        worn_on    TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (garment_id) REFERENCES garments (id) ON DELETE CASCADE
      );`,

      `CREATE INDEX IF NOT EXISTS idx_wear_log_garment ON wear_log (garment_id);`,
      `CREATE INDEX IF NOT EXISTS idx_wear_log_worn_on ON wear_log (worn_on);`,
    ],
  },
  {
    version: 2,
    name: 'create plans and style twins',
    statements: [
      // Something the user is dressing for on a given day. Genie's "Coming up"
      // row and the Outfits tab both read this; a plan with `outfit_name`
      // filled in is one the user has already settled.
      `CREATE TABLE IF NOT EXISTS plans (
        id           TEXT    PRIMARY KEY NOT NULL,
        title        TEXT    NOT NULL,
        subtitle     TEXT,
        occasion     TEXT,
        style_intent TEXT,
        planned_on   TEXT    NOT NULL,
        outfit_name  TEXT,
        is_group     INTEGER NOT NULL DEFAULT 0,
        created_at   TEXT    NOT NULL,
        updated_at   TEXT    NOT NULL
      );`,

      `CREATE INDEX IF NOT EXISTS idx_plans_planned_on ON plans (planned_on);`,

      // People whose wardrobe overlaps the user's. Read-only here: matches are
      // computed by the service, never edited in the app.
      `CREATE TABLE IF NOT EXISTS style_twins (
        id            TEXT    PRIMARY KEY NOT NULL,
        name          TEXT    NOT NULL,
        match_percent INTEGER NOT NULL,
        created_at    TEXT    NOT NULL
      );`,

      `CREATE INDEX IF NOT EXISTS idx_style_twins_match ON style_twins (match_percent DESC);`,
    ],
  },
  {
    version: 3,
    name: 'create shop catalogue',
    statements: [
      // Pieces the Shop tab offers. This is a local cache of a catalogue the
      // service owns, not something the user edits: the app only ever reads it,
      // and `match_percent` is the score the recommender assigned.
      //
      // `occasions` is JSON for the same reason the garment lists are — it is
      // only ever read whole, and the catalogue is small.
      `CREATE TABLE IF NOT EXISTS shop_items (
        id            TEXT    PRIMARY KEY NOT NULL,
        name          TEXT    NOT NULL,
        type          TEXT    NOT NULL,
        color         TEXT,
        store         TEXT    NOT NULL,
        store_kind    TEXT    NOT NULL,
        city          TEXT    NOT NULL,
        price         INTEGER NOT NULL,
        currency      TEXT    NOT NULL DEFAULT 'ILS',
        match_percent INTEGER NOT NULL,
        new_outfits   INTEGER NOT NULL DEFAULT 0,
        occasions     TEXT    NOT NULL DEFAULT '[]',
        is_sponsored  INTEGER NOT NULL DEFAULT 0,
        created_at    TEXT    NOT NULL
      );`,

      `CREATE INDEX IF NOT EXISTS idx_shop_items_match ON shop_items (match_percent DESC);`,
      `CREATE INDEX IF NOT EXISTS idx_shop_items_price ON shop_items (price);`,
    ],
  },
  {
    version: 4,
    name: 'create outfits, boards and outfit history',
    statements: [
      // A folder the user puts outfits in: Work, Dinners, Weekend. Named
      // rather than fixed, because the whole point is that the user decides
      // what their life is divided into.
      `CREATE TABLE IF NOT EXISTS boards (
        id         TEXT NOT NULL PRIMARY KEY,
        name       TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,

      // Case-insensitive, so "Work" and "work" cannot both exist — the user
      // would see two boards they cannot tell apart.
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_boards_name ON boards (name COLLATE NOCASE);`,

      // A saved combination. `board_id` is nullable and clears itself when a
      // board is deleted, which is the behaviour the prototype describes:
      // deleting a board keeps its outfits, marked "No board".
      `CREATE TABLE IF NOT EXISTS outfits (
        id           TEXT    NOT NULL PRIMARY KEY,
        name         TEXT    NOT NULL,
        board_id     TEXT,
        worn_count   INTEGER NOT NULL DEFAULT 0,
        last_worn_at TEXT,
        created_at   TEXT    NOT NULL,
        updated_at   TEXT    NOT NULL,
        FOREIGN KEY (board_id) REFERENCES boards (id) ON DELETE SET NULL
      );`,

      `CREATE INDEX IF NOT EXISTS idx_outfits_board ON outfits (board_id);`,
      `CREATE INDEX IF NOT EXISTS idx_outfits_worn ON outfits (worn_count DESC);`,

      // Which garments make up an outfit, and in what order they are drawn.
      // A join table here rather than a JSON list, because this is the one
      // relation that is queried from both ends: an outfit's pieces, and
      // "which outfits use this piece" when a garment is deleted.
      `CREATE TABLE IF NOT EXISTS outfit_items (
        outfit_id  TEXT    NOT NULL,
        garment_id TEXT    NOT NULL,
        position   INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (outfit_id, garment_id),
        FOREIGN KEY (outfit_id) REFERENCES outfits (id) ON DELETE CASCADE,
        FOREIGN KEY (garment_id) REFERENCES garments (id) ON DELETE CASCADE
      );`,

      `CREATE INDEX IF NOT EXISTS idx_outfit_items_garment ON outfit_items (garment_id);`,

      // Everything Genie has suggested, and what became of it. Kept apart from
      // `outfits` because most of it was never saved: an entry the user turned
      // down still has to be here, or "Not for me" could not be undone.
      //
      // `name` and `context` are copies rather than joins on purpose — this is
      // a log of what was shown at the time, and it must not change because
      // the outfit was later renamed or its board deleted.
      `CREATE TABLE IF NOT EXISTS outfit_history (
        id           TEXT NOT NULL PRIMARY KEY,
        outfit_id    TEXT,
        name         TEXT NOT NULL,
        context      TEXT NOT NULL,
        state        TEXT NOT NULL,
        happened_on  TEXT NOT NULL,
        created_at   TEXT NOT NULL,
        FOREIGN KEY (outfit_id) REFERENCES outfits (id) ON DELETE SET NULL
      );`,

      `CREATE INDEX IF NOT EXISTS idx_outfit_history_day ON outfit_history (happened_on DESC);`,

      // A plan can now point at a saved outfit instead of only naming one.
      // `outfit_name` stays: a plan may be settled on something that was never
      // saved, and the Genie tab shows that name either way.
      `ALTER TABLE plans ADD COLUMN outfit_id TEXT REFERENCES outfits (id) ON DELETE SET NULL;`,
    ],
  },
  {
    version: 5,
    name: 'give style twins a profile and a relationship',
    statements: [
      // The twin list used to be friends only. It now also holds people who
      // asked to connect and people the service suggests, so the one table
      // can back both the Genie card and the Style twins page. Existing rows
      // were all friends, which is what the default says.
      `ALTER TABLE style_twins ADD COLUMN relation TEXT NOT NULL DEFAULT 'friend';`,
      `ALTER TABLE style_twins ADD COLUMN handle TEXT;`,
      // The three parts of the match score, each 0–100. Null when the service
      // only sent the overall figure — the profile then hides the bars rather
      // than drawing zeros nobody computed.
      `ALTER TABLE style_twins ADD COLUMN style_percent INTEGER;`,
      `ALTER TABLE style_twins ADD COLUMN colour_percent INTEGER;`,
      `ALTER TABLE style_twins ADD COLUMN fit_percent INTEGER;`,
      // What the two wardrobes share, as short phrases: "Minimal", "Olive and
      // beige". JSON, like the other list columns.
      `ALTER TABLE style_twins ADD COLUMN traits TEXT NOT NULL DEFAULT '[]';`,
      // The one way they differ, said plainly: "She wears more prints".
      `ALTER TABLE style_twins ADD COLUMN difference TEXT;`,
      `ALTER TABLE style_twins ADD COLUMN shared_outfits INTEGER NOT NULL DEFAULT 0;`,
      `CREATE INDEX IF NOT EXISTS idx_style_twins_relation ON style_twins (relation);`,
    ],
  },
  {
    version: 6,
    name: 'shared boards and what twins share',
    statements: [
      // What a twin has chosen to share with the user, as the service would
      // send it: their boards, how they wear pieces like the user's, and
      // their take on the user's outfits. JSON, read whole, never queried.
      `ALTER TABLE style_twins ADD COLUMN boards TEXT NOT NULL DEFAULT '[]';`,
      `ALTER TABLE style_twins ADD COLUMN looks TEXT NOT NULL DEFAULT '[]';`,
      `ALTER TABLE style_twins ADD COLUMN take TEXT;`,
      // Sharing one of the user's boards: with which twins, and whether they
      // may only look or also add ideas.
      `ALTER TABLE boards ADD COLUMN shared_with TEXT NOT NULL DEFAULT '[]';`,
      `ALTER TABLE boards ADD COLUMN share_access TEXT NOT NULL DEFAULT 'view';`,
      // A board saved from a twin. Its outfits are made of the twin's
      // clothes, which the user does not own, so they cannot be rows in
      // `outfits`; the board keeps a snapshot of what the twin shared.
      `ALTER TABLE boards ADD COLUMN from_twin_id TEXT REFERENCES style_twins (id) ON DELETE CASCADE;`,
      `ALTER TABLE boards ADD COLUMN from_snapshot TEXT;`,
    ],
  },
  {
    version: 7,
    name: 'garment fit',
    statements: [
      // How a piece is cut: slim, regular or oversized. Null when unknown —
      // the detector cannot tell, and a piece added before this existed
      // should not claim to be "regular".
      `ALTER TABLE garments ADD COLUMN fit TEXT;`,
    ],
  },
  {
    version: 8,
    name: 'garment embeddings',
    statements: [
      // What a piece looks like to CLIP: 512 float32s, little-endian, as the
      // embedder returns them. A table of its own rather than a column, so
      // listing the wardrobe never drags 2 KB per row it does not need, and
      // so deleting a garment takes its vector with it.
      //
      // `model` names the graph that made the vector. Vectors from different
      // models live in different spaces and must not be compared, so a
      // re-export can find and replace the old ones instead of mixing them.
      `CREATE TABLE IF NOT EXISTS garment_embeddings (
        garment_id TEXT PRIMARY KEY NOT NULL REFERENCES garments (id) ON DELETE CASCADE,
        model      TEXT NOT NULL,
        vector     BLOB NOT NULL,
        created_at TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 9,
    name: 'history remembers its pieces',
    statements: [
      // A history row found its pieces only through a saved outfit, so a
      // suggestion that was shown and never saved had nothing to draw. Now it
      // keeps the garment ids it was made of (JSON, like the other lists);
      // the saved outfit still wins when there is one.
      `ALTER TABLE outfit_history ADD COLUMN garment_ids TEXT NOT NULL DEFAULT '[]';`,
    ],
  },
  {
    version: 10,
    name: 'plans imported from a calendar',
    statements: [
      // The calendar event a plan was imported from, so importing again finds
      // what is already here instead of adding it twice. Null for plans the
      // user typed in. The id is the phone calendar's own, never sent anywhere.
      `ALTER TABLE plans ADD COLUMN calendar_event_id TEXT;`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_plans_calendar_event ON plans (calendar_event_id)
         WHERE calendar_event_id IS NOT NULL;`,
    ],
  },
];

/** The version the code expects. Derived, so it can never drift. */
export const TARGET_SCHEMA_VERSION = MIGRATIONS.length;
