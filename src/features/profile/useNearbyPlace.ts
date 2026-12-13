/**
 * Where the user is, as a place name.
 *
 * This is the app's one device-permission feature, and it asks for the least it
 * can: foreground location only, at coarse accuracy, and it keeps nothing but
 * the resulting name. No coordinates are stored, nothing is sent anywhere, and
 * there is no background tracking — a wardrobe app has no business following
 * anyone around.
 *
 * The permission is never assumed. Every outcome iOS and Android can give is a
 * state here, including "denied and will not ask again", which needs the system
 * Settings app rather than another prompt.
 */

import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import { usePreferencesStore } from '@/store/preferences-store';

export type NearbyPlaceStatus =
  /** Reading the current permission, or waiting on a fix. */
  | 'checking'
  /** Permission not asked for yet. */
  | 'idle'
  /** Refused. `canAskAgain` says whether a prompt is still possible. */
  | 'denied'
  /** Granted, but the device could not produce a usable place. */
  | 'unavailable'
  | 'ready';

export type NearbyPlace = {
  status: NearbyPlaceStatus;
  /** A human place name such as "Nablus" — never coordinates. */
  place: string | null;
  /** False once the system will no longer show a prompt. */
  canAskAgain: boolean;
  /** Asks for permission if needed, then looks the place up. */
  ask: () => Promise<void>;
  error: string | null;
};

/** The outcome of one lookup. Null means no lookup has finished yet. */
type Lookup = { place: string | null; error: string | null };

/** Picks the most useful name the geocoder returned, coarse before fine. */
function describe(address: Location.LocationGeocodedAddress | undefined): string | null {
  if (!address) return null;
  const name = address.city ?? address.subregion ?? address.district ?? address.region;
  if (!name) return address.country ?? null;
  return address.country && address.country !== name ? `${name}, ${address.country}` : name;
}

export function useNearbyPlace(): NearbyPlace {
  const [permission, requestPermission] = Location.useForegroundPermissions();
  // Settings › Privacy can turn location off; then the phone's position is
  // never read, even with the permission granted, until the user asks again.
  const allowed = usePreferencesStore((state) => state.privacy.nearbyStores);
  const updatePreferences = usePreferencesStore((state) => state.update);
  const [lookup, setLookup] = useState<Lookup | null>(null);

  // Guards the automatic lookup. A ref rather than state on purpose: this must
  // not cause a render, and it must be readable the moment the effect runs.
  const started = useRef(false);

  /**
   * Last known position first: it is instant and usually good enough for a
   * city name, where a fresh fix can take seconds and spin up the GPS.
   *
   * Sets no state before its first `await`, so it is safe to start from an
   * effect without triggering a cascading render.
   */
  const lookUp = useCallback(async () => {
    try {
      const position =
        (await Location.getLastKnownPositionAsync()) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));

      const [address] = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      setLookup({ place: describe(address), error: null });
    } catch (cause) {
      setLookup({
        place: null,
        error: cause instanceof Error ? cause.message : String(cause),
      });
    }
  }, []);

  // Permission already granted from a previous run: fill the name in without
  // making the user press anything.
  useEffect(() => {
    if (!allowed || permission?.granted !== true || started.current) return;
    started.current = true;
    void lookUp();
  }, [allowed, permission?.granted, lookUp]);

  const ask = useCallback(async () => {
    // Asking is the user turning location back on.
    if (!allowed) updatePreferences('privacy', { nearbyStores: true });
    const result = permission?.granted ? permission : await requestPermission();
    if (!result.granted) return;
    started.current = true;
    setLookup(null);
    await lookUp();
  }, [allowed, updatePreferences, permission, requestPermission, lookUp]);

  /**
   * Derived rather than stored, so it cannot disagree with the permission or
   * the lookup. "Granted but nothing back yet" is what `checking` means.
   */
  const status: NearbyPlaceStatus = !allowed
    ? 'idle'
    : permission === null
      ? 'checking'
      : !permission.granted
        ? permission.status === Location.PermissionStatus.UNDETERMINED
          ? 'idle'
          : 'denied'
        : lookup === null
          ? 'checking'
          : lookup.place !== null
            ? 'ready'
            : 'unavailable';

  return {
    status,
    place: lookup?.place ?? null,
    canAskAgain: permission?.canAskAgain ?? true,
    ask,
    error: lookup?.error ?? null,
  };
}
