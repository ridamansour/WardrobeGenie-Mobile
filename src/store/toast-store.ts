/**
 * The one toast, and its Undo.
 *
 * The guidelines ask for Undo wherever a change is cheap to reverse, and for a
 * confirmation wherever it is not. This store is the Undo half: a screen
 * performs the change, then shows a toast carrying the action that reverses it.
 *
 * Only one toast exists at a time. A second `show` replaces the first, which is
 * deliberate — stacked toasts bury the Undo the user is reaching for.
 */

import { create } from 'zustand';

import { UNDO_TIMEOUT_MS } from '@/theme/tokens';

export type Toast = {
  id: number;
  message: string;
  /** Optional second line, e.g. "You have 37 pieces now." */
  detail?: string;
  /** Label for the action button. Defaults to "Undo" at the call site. */
  actionLabel?: string;
  /** Runs when the action is pressed. The toast closes first. */
  onAction?: () => void | Promise<void>;
  /** Marks the toast as an error so it is announced assertively. */
  tone: 'neutral' | 'error';
};

export type ToastInput = Omit<Toast, 'id' | 'tone'> & { tone?: Toast['tone'] };

type ToastState = {
  toast: Toast | null;
  show: (input: ToastInput) => void;
  /** Runs the toast's action, then dismisses it. */
  runAction: () => void;
  dismiss: () => void;
};

let nextId = 1;
let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

export const useToastStore = create<ToastState>()((set, get) => ({
  toast: null,

  show: (input) => {
    clearTimer();
    const toast: Toast = { id: nextId++, tone: 'neutral', ...input };
    set({ toast });

    timer = setTimeout(() => {
      // Only dismiss if this is still the toast on screen; a newer one has its
      // own timer and must keep its full time.
      if (get().toast?.id === toast.id) set({ toast: null });
    }, UNDO_TIMEOUT_MS);
  },

  runAction: () => {
    const { toast } = get();
    if (!toast) return;
    clearTimer();
    set({ toast: null });
    void toast.onAction?.();
  },

  dismiss: () => {
    clearTimer();
    set({ toast: null });
  },
}));

/** Imperative helper for code outside React, such as a repository error path. */
export const showToast = (input: ToastInput) => useToastStore.getState().show(input);
