/**
 * Opens the phone's maps app on a store.
 *
 * A search rather than a pin, because the catalogue holds a store's name and
 * city, not its coordinates. The universal Google Maps link opens whichever
 * maps app the phone hands it to, and a browser when there is none.
 */

import { Linking } from 'react-native';

export async function openDirections(store: string, city?: string | null): Promise<boolean> {
  const query = encodeURIComponent([store, city].filter(Boolean).join(', '));
  try {
    await Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
    return true;
  } catch {
    return false;
  }
}
