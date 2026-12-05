/**
 * Write-behind saving for the garment detail screen.
 *
 * The detail screen has no Save button — the guidelines treat editing a field
 * as the decision itself. Sending every keystroke to SQLite would mean a write
 * and a full list re-read per character, so changes are collected and written
 * once the user pauses, and flushed immediately when the screen closes.
 *
 * Patches are merged, not queued, so typing a name and then changing a chip
 * costs one UPDATE, not two.
 */

import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import type { GarmentPatch } from '@/db/types';
import { showToast } from '@/store/toast-store';
import { useWardrobeStore } from '@/store/wardrobe-store';

/** Long enough to swallow a burst of typing, short enough to feel immediate. */
const AUTOSAVE_DELAY_MS = 500;

export type GarmentAutosave = {
  /** Records a change and schedules the write. */
  queue: (patch: GarmentPatch) => void;
  /** Writes anything outstanding right now. */
  flush: () => void;
};

export function useGarmentAutosave(id: string): GarmentAutosave {
  const { t } = useTranslation();
  const editGarment = useWardrobeStore((state) => state.editGarment);

  const pending = useRef<GarmentPatch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    const patch = pending.current;
    if (Object.keys(patch).length === 0) return;
    // Cleared before the write, so a failure cannot replay the same patch and
    // a change made during the write is not lost.
    pending.current = {};

    void editGarment(id, patch).catch((error: unknown) => {
      // The screen already shows the new value, so a silent failure would be a
      // lie. Say so, and keep the change on screen for the user to retry.
      showToast({
        message: t('common.retry'),
        detail: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    });
  }, [editGarment, id, t]);

  const queue = useCallback(
    (patch: GarmentPatch) => {
      pending.current = { ...pending.current, ...patch };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, AUTOSAVE_DELAY_MS);
    },
    [flush],
  );

  // Leaving the screen must not drop the last edit.
  useEffect(() => flush, [flush]);

  return { queue, flush };
}
