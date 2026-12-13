/**
 * Today's weather, from Open-Meteo.
 *
 * Open-Meteo (open-meteo.com) is free for non-commercial use and needs no
 * key, so there is no secret to ship in the app. One request returns the
 * current temperature and condition plus today's high and low.
 *
 * Privacy, in the order it is decided:
 *   - the location setting (Settings › Privacy) is checked first; when it is
 *     off the phone's location is never read and there is no weather
 *   - the position is coarse (the last known fix, else a low-accuracy one)
 *   - it is rounded to two decimals, about a kilometre, before it leaves the
 *     phone, and that rounded pair is the only thing sent
 *   - nothing is stored; the answer is kept in memory for half an hour
 */

import * as Location from 'expo-location';

export type WeatherCondition =
  | 'clear'
  | 'partlyCloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunder';

export type Weather = {
  /** Now, °C, rounded. */
  temperature: number;
  high: number;
  low: number;
  condition: WeatherCondition;
  isDay: boolean;
  fetchedAt: number;
};

export type WeatherResult =
  | { ok: true; weather: Weather }
  | { ok: false; reason: 'locationOff' | 'noPermission' | 'noPosition' | 'network' };

/** How long one answer is used before asking again. */
const FRESH_FOR_MS = 30 * 60 * 1000;

let cached: Weather | null = null;

/**
 * WMO weather codes, as Open-Meteo reports them, grouped into what changes
 * what you wear. https://open-meteo.com/en/docs (WMO Weather interpretation).
 */
export function conditionOf(code: number): WeatherCondition {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2) return 'partlyCloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'thunder';
  return 'cloudy';
}

/**
 * @param locationAllowed the user's location setting.
 * @param mayAsk whether to show the permission prompt if it has never been
 *   answered. False for background refreshes, so a prompt only ever follows
 *   the user opening Genie.
 */
export async function getWeather(locationAllowed: boolean, mayAsk: boolean): Promise<WeatherResult> {
  if (!locationAllowed) return { ok: false, reason: 'locationOff' };
  if (cached && Date.now() - cached.fetchedAt < FRESH_FOR_MS) return { ok: true, weather: cached };

  let permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted && mayAsk && permission.canAskAgain) {
    permission = await Location.requestForegroundPermissionsAsync();
  }
  if (!permission.granted) return { ok: false, reason: 'noPermission' };

  let position: Location.LocationObject | null = null;
  try {
    position =
      (await Location.getLastKnownPositionAsync({ maxAge: 3 * 60 * 60 * 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
  } catch {
    position = null;
  }
  if (!position) return { ok: false, reason: 'noPosition' };

  const latitude = round2(position.coords.latitude);
  const longitude = round2(position.coords.longitude);

  try {
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${latitude}&longitude=${longitude}` +
      '&current=temperature_2m,weather_code,is_day' +
      '&daily=temperature_2m_max,temperature_2m_min' +
      '&forecast_days=1&timezone=auto';
    const response = await fetch(url);
    if (!response.ok) return { ok: false, reason: 'network' };
    const body = (await response.json()) as OpenMeteoResponse;

    cached = {
      temperature: Math.round(body.current.temperature_2m),
      high: Math.round(body.daily.temperature_2m_max[0] ?? body.current.temperature_2m),
      low: Math.round(body.daily.temperature_2m_min[0] ?? body.current.temperature_2m),
      condition: conditionOf(body.current.weather_code),
      isDay: body.current.is_day === 1,
      fetchedAt: Date.now(),
    };
    return { ok: true, weather: cached };
  } catch {
    return { ok: false, reason: 'network' };
  }
}

/** Forgets the cached answer, e.g. when the location setting changes. */
export function clearWeather(): void {
  cached = null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

type OpenMeteoResponse = {
  current: { temperature_2m: number; weather_code: number; is_day: number };
  daily: { temperature_2m_max: number[]; temperature_2m_min: number[] };
};
