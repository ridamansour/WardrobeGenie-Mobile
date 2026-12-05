/**
 * What the current session is about: who is signed in, and what the user is
 * currently asking Genie for.
 *
 * This is the store that makes moving between tabs feel continuous. Pick
 * "Work" on Genie, wander into Clothes to check a jacket, come back — the
 * occasion is still selected, because it lives here rather than in the Genie
 * screen's own state.
 *
 * Not persisted: an occasion is a thing you are doing now, not a setting. The
 * profile fields are filled from the seed script or, later, from Firebase Auth
 * — never typed into the UI, so nothing here is hardcoded to a person.
 */

import { create } from 'zustand';

import type { OccasionId, StyleIntentId } from '@/constants/taxonomy';

type SessionState = {
  /** Firebase Auth uid once sign-in is wired up; null while signed out. */
  userId: string | null;
  /** Shown in the greeting. Null renders a greeting without a name. */
  displayName: string | null;

  /** What Genie is being asked for right now. */
  occasion: OccasionId | null;
  styleIntent: StyleIntentId | null;
  /** Free-text description, when the user types instead of picking chips. */
  description: string;
  /** The planned day driving the request, when one was tapped. */
  planId: string | null;

  setUser: (user: { userId: string; displayName: string | null } | null) => void;
  setOccasion: (occasion: OccasionId | null) => void;
  setStyleIntent: (styleIntent: StyleIntentId | null) => void;
  setDescription: (description: string) => void;
  setPlanId: (planId: string | null) => void;
  /** Clears the request but keeps the signed-in user. */
  clearRequest: () => void;
};

export const useSessionStore = create<SessionState>()((set) => ({
  userId: null,
  displayName: null,
  occasion: null,
  styleIntent: null,
  description: '',
  planId: null,

  setUser: (user) =>
    set({ userId: user?.userId ?? null, displayName: user?.displayName ?? null }),
  setOccasion: (occasion) => set({ occasion }),
  setStyleIntent: (styleIntent) => set({ styleIntent }),
  setDescription: (description) => set({ description }),
  // Picking a day replaces whatever was typed: they are two ways of saying
  // the same thing, and keeping both would make the request ambiguous.
  setPlanId: (planId) => set(planId === null ? { planId } : { planId, description: '' }),
  clearRequest: () =>
    set({ occasion: null, styleIntent: null, description: '', planId: null }),
}));
