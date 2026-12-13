/**
 * The weather as words: a short form for the Results bar ("Light rain,
 * 14°C") and the full Genie line, which also says what to do when there is
 * no weather to show.
 */

import { useTranslation } from 'react-i18next';

import { useWeatherStore } from '@/store/weather-store';

export type WeatherText = {
  /** "Sunny, 24°C", or null with no weather. */
  short: string | null;
  /** The Genie line, in every state. */
  line: string;
  hasWeather: boolean;
  /** True when Settings is where the user turns it on. */
  fixInSettings: boolean;
};

export function useWeatherText(): WeatherText {
  const { t } = useTranslation();
  const result = useWeatherStore((state) => state.result);
  const loading = useWeatherStore((state) => state.loading);

  if (result?.ok) {
    const { weather } = result;
    const condition = t(`weather.condition.${weather.condition}`);
    const short = t('weather.short', { condition, temp: weather.temperature });
    return {
      short,
      line: t('weather.line', { summary: short, high: weather.high, low: weather.low }),
      hasWeather: true,
      fixInSettings: false,
    };
  }

  if (result === null || loading) {
    return { short: null, line: t('weather.loading'), hasWeather: false, fixInSettings: false };
  }

  return {
    short: null,
    line: t(`weather.unavailable.${result.reason}`),
    hasWeather: false,
    fixInSettings: result.reason === 'locationOff' || result.reason === 'noPermission',
  };
}
