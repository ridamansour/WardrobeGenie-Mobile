/**
 * The batch being added: the photos taken, and what was found in them.
 *
 * In a store rather than in the capture screen's state because the flow is
 * two screens and a user may wander off between them. Walking to Clothes to
 * check whether you already own something, and coming back to a review screen
 * that has forgotten nine garments, would be the worst moment in the app to
 * lose work.
 *
 * Not persisted. A batch is a few minutes of work on photos in the cache
 * directory; restoring it a week later would point at files the system has
 * long since deleted.
 */

import { create } from 'zustand';

import type { GarmentPartId, GarmentTypeId } from '@/constants/taxonomy';
import type { Detection } from '@/services/detection';

/** One photo in the batch. */
export type Shot = {
  id: string;
  uri: string;
  /** Set once the photo has been read. */
  status: 'pending' | 'reading' | 'read' | 'failed';
  /** How many garments came out of it. Zero is a real answer. */
  found: number;
};

/**
 * One garment found in a photo, as the review screen holds it.
 *
 * The detection is kept alongside the editable fields so the screen can still
 * say what the model actually thought after the user has corrected it.
 */
export type Found = {
  id: string;
  shotId: string;
  /** Null when the piece was entered by hand rather than detected. */
  detection: Detection | null;

  type: GarmentTypeId;
  primaryColor: string | null;
  parts: GarmentPartId[];
  /** Ticked pieces are the ones that get saved. */
  keep: boolean;
  /** True once the user has answered the question on this row. */
  resolved: boolean;
};

type AddState = {
  shots: Shot[];
  found: Found[];
  /** True while any photo is being read. */
  reading: boolean;

  addShots: (uris: string[]) => Shot[];
  removeShot: (id: string) => void;
  setShotStatus: (id: string, status: Shot['status'], found?: number) => void;
  setReading: (reading: boolean) => void;

  addFound: (items: Found[]) => void;
  patchFound: (id: string, patch: Partial<Found>) => void;
  toggleKeep: (id: string) => void;

  reset: () => void;
};

let counter = 0;
/** Ids only have to be unique within one batch, so a counter is enough. */
const nextId = (prefix: string) => `${prefix}${(counter += 1)}`;

export const useAddStore = create<AddState>()((set) => ({
  shots: [],
  found: [],
  reading: false,

  addShots: (uris) => {
    const shots: Shot[] = uris.map((uri) => ({
      id: nextId('shot'),
      uri,
      status: 'pending',
      found: 0,
    }));
    set((state) => ({ shots: [...state.shots, ...shots] }));
    return shots;
  },

  removeShot: (id) =>
    set((state) => ({
      shots: state.shots.filter((shot) => shot.id !== id),
      // Whatever came out of that photo goes with it; leaving the pieces
      // behind would offer the user a garment they can no longer see.
      found: state.found.filter((item) => item.shotId !== id),
    })),

  setShotStatus: (id, status, found) =>
    set((state) => ({
      shots: state.shots.map((shot) =>
        shot.id === id ? { ...shot, status, found: found ?? shot.found } : shot,
      ),
    })),

  setReading: (reading) => set({ reading }),

  addFound: (items) => set((state) => ({ found: [...state.found, ...items] })),

  patchFound: (id, patch) =>
    set((state) => ({
      found: state.found.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    })),

  toggleKeep: (id) =>
    set((state) => ({
      found: state.found.map((item) =>
        item.id === id ? { ...item, keep: !item.keep } : item,
      ),
    })),

  reset: () => set({ shots: [], found: [], reading: false }),
}));

/** Makes a review row out of a detection. */
export function foundFromDetection(shotId: string, detection: Detection): Found {
  return {
    id: nextId('found'),
    shotId,
    detection,
    type: detection.type,
    primaryColor: detection.primaryColor,
    parts: detection.parts,
    // Everything found starts ticked. The user is adding clothes; making them
    // tick nine boxes to do the thing they asked for is work for its own sake.
    keep: true,
    resolved: detection.confident,
  };
}

export const useShots = () => useAddStore((state) => state.shots);
export const useFound = () => useAddStore((state) => state.found);
