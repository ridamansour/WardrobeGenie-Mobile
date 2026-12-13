/**
 * The Free plan's limits, in one place.
 *
 * Genie, Profile and Settings › Usage all show the daily search meter; reading
 * it from here keeps the three from disagreeing.
 *
 * `SEARCHES_USED_TODAY` is a stand-in. Searches are run by the recommendation
 * service, which counts them; until it is connected there is nothing on the
 * phone to count, so this mirrors the prototype's meter.
 */

export const FREE_SEARCHES_PER_DAY = 3;
export const SEARCHES_USED_TODAY = 1;

/** Plus's monthly try-on allowance, as the plan page and usage page state it. */
export const PLUS_TRY_ONS_PER_MONTH = 30;
