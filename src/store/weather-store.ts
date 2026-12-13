/**
 * Today's weather, shared by Genie (the line under the request) and Results
 * (the request bar, and the temperature the recommender dresses for).
 */

import { create } from 'zustand';

import { clearWeather, getWeather, type WeatherResult } from '@/services/weather';
import { usePreferencesStore } from './preferences-store';

type WeatherState = {
  result: WeatherResult | null;
  loading: boolean;
  /** Reads the weather; `mayAsk` lets it show the location prompt once. */
  load: (mayAsk: boolean) => Promise<void>;
};

export const useWeatherStore = create<WeatherState>()((set, get) => ({
  result: null,
  loading: false,

  load: async (mayAsk) => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const allowed = usePreferencesStore.getState().privacy.nearbyStores;
      set({ result: await getWeather(allowed, mayAsk) });
    } finally {
      set({ loading: false });
    }
  },
}));

/** Today's temperature, or null when there is no weather to go by. */
export const useTemperature = () =>
  useWeatherStore((state) => (state.result?.ok ? state.result.weather.temperature : null));

// Turning location off forgets the weather at once; turning it on reads it.
usePreferencesStore.subscribe((state, previous) => {
  if (state.privacy.nearbyStores === previous.privacy.nearbyStores) return;
  clearWeather();
  void useWeatherStore.getState().load(false);
});
