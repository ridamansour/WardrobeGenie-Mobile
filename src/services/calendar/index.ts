/**
 * Upcoming events from the phone's calendars — Google, Samsung, Outlook,
 * Apple, whichever accounts the phone syncs — read so they can become plans.
 *
 * Read only, and only when the user taps Import: nothing is written to their
 * calendars and nothing leaves the phone. What is kept is the plan the user
 * chose to import, plus the event's id so importing again skips it.
 *
 * `expo-calendar` loads its native module at import time and throws when the
 * module is missing (an older build, or Expo Go's stub). So, as with ONNX
 * Runtime, the module is checked first and the package required only after.
 */

import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

import type { OccasionId } from '@/constants/taxonomy';
import { toDayString } from '@/lib/dates';

type CalendarModule = typeof import('expo-calendar');

export type CalendarEvent = {
  /**
   * The event's id and its day together: a repeating event can share one id
   * across occurrences, and each occurrence is its own plan.
   */
  id: string;
  title: string;
  location: string | null;
  /** The local day it starts on. */
  day: string;
  /** "09:30", or null for an all-day event. */
  time: string | null;
  calendarTitle: string;
  /** Guessed from the title, for Genie to dress for; the user can change it. */
  occasion: OccasionId | null;
};

export type CalendarResult =
  | { ok: true; events: CalendarEvent[] }
  | { ok: false; reason: 'unavailable' | 'noPermission' | 'failed'; detail?: string };

/** How far ahead to look: the two weeks Genie plans for. */
export const LOOKAHEAD_DAYS = 14;

function loadCalendar(): CalendarModule | null {
  if (isRunningInExpoGo() || requireOptionalNativeModule('CalendarNext') === null) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-calendar') as CalendarModule;
  } catch {
    return null;
  }
}

export function calendarAvailable(): boolean {
  return loadCalendar() !== null;
}

/**
 * Words that say what kind of day an event is. First match wins, so the
 * specific ones come before the general. English is matched as whole words;
 * Arabic as substrings, because JavaScript's `\b` only knows Latin letters
 * and would never match an Arabic word.
 */
const OCCASION_WORDS: [OccasionId, string[], string[]][] = [
  ['wedding', ['wedding', 'engagement', 'henna', 'zaffe', 'nikah'], ['عرس', 'زفاف', 'خطوبة']],
  ['formal', ['gala', 'ceremony', 'graduation', 'award', 'black tie', 'reception'], ['حفل', 'تخرج']],
  ['work', ['interview', 'meeting', 'client', 'office', 'presentation', 'standup', 'stand-up', 'conference', '1:1'], ['اجتماع', 'مقابلة']],
  ['university', ['lecture', 'class', 'exam', 'final', 'midterm', 'quiz', 'seminar', 'lab', 'tutorial', 'course', 'university', 'campus'], ['محاضرة', 'امتحان', 'جامعة']],
  ['dateNight', ['date', 'dinner', 'anniversary'], ['عشاء']],
  ['sport', ['gym', 'run', 'yoga', 'football', 'match', 'training', 'workout', 'swim', 'tennis', 'padel'], ['نادي', 'تمرين']],
  ['travel', ['flight', 'trip', 'airport', 'travel', 'train', 'hotel'], ['رحلة', 'سفر', 'مطار']],
  ['casual', ['coffee', 'brunch', 'lunch', 'picnic', 'birthday', 'party', 'hangout'], ['قهوة', 'غداء', 'عيد ميلاد']],
];

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MATCHERS = OCCASION_WORDS.map(
  ([occasion, english, arabic]) =>
    [occasion, new RegExp(`\\b(?:${english.map(escape).join('|')})\\b`, 'i'), arabic] as const,
);

export function guessOccasion(title: string): OccasionId | null {
  for (const [occasion, english, arabic] of MATCHERS) {
    if (english.test(title) || arabic.some((word) => title.includes(word))) return occasion;
  }
  return null;
}

/**
 * Whether the calendar may be read, asking once if allowed to.
 *
 * On Android this goes through React Native's PermissionsAndroid for
 * READ_CALENDAR alone, not expo-calendar's own functions: those report
 * "granted" only when read *and* write are both held, and this app blocks
 * the write permission (app.json) because it never writes. The calls that
 * read events only need read, so read is all that is asked for.
 */
async function readAccess(Calendar: CalendarModule, mayAsk: boolean): Promise<boolean> {
  if (Platform.OS === 'android') {
    const permission = PermissionsAndroid.PERMISSIONS.READ_CALENDAR;
    if (await PermissionsAndroid.check(permission)) return true;
    if (!mayAsk) return false;
    return (await PermissionsAndroid.request(permission)) === PermissionsAndroid.RESULTS.GRANTED;
  }

  let permission = await Calendar.getCalendarPermissions();
  if (!permission.granted && mayAsk && permission.canAskAgain) {
    permission = await Calendar.requestCalendarPermissions();
  }
  return permission.granted;
}

/**
 * The next two weeks of events across every calendar the phone shows.
 *
 * @param mayAsk whether to show the permission prompt. Always true here: this
 *   only runs when the user has just tapped Import.
 */
export async function upcomingEvents(mayAsk = true): Promise<CalendarResult> {
  const Calendar = loadCalendar();
  if (!Calendar) return { ok: false, reason: 'unavailable' };

  try {
    if (!(await readAccess(Calendar, mayAsk))) return { ok: false, reason: 'noPermission' };

    const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
    if (calendars.length === 0) return { ok: true, events: [] };
    const titles = new Map(calendars.map((calendar) => [calendar.id, calendar.title]));

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + LOOKAHEAD_DAYS);

    const raw = await Calendar.listEvents(calendars, start, end);

    const events: CalendarEvent[] = raw
      .filter((event) => event.title.trim().length > 0)
      .map((event) => {
        const begins = new Date(event.startDate);
        return {
          id: `${event.id}@${toDayString(begins)}`,
          title: event.title.trim(),
          location: event.location?.trim() || null,
          day: toDayString(begins),
          time: event.allDay
            ? null
            : `${String(begins.getHours()).padStart(2, '0')}:${String(begins.getMinutes()).padStart(2, '0')}`,
          calendarTitle: titles.get(event.calendarId) ?? '',
          occasion: guessOccasion(event.title),
        };
      })
      .sort((a, b) => (a.day + (a.time ?? '')).localeCompare(b.day + (b.time ?? '')));

    // A recurring event listed twice on one day by two calendars is one plan.
    const seen = new Set<string>();
    return {
      ok: true,
      events: events.filter((event) => {
        const key = `${event.day}|${event.title.toLowerCase()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
    };
  } catch (error) {
    return { ok: false, reason: 'failed', detail: error instanceof Error ? error.message : String(error) };
  }
}
