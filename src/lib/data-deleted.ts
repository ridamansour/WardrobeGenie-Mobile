/**
 * Set once the user deletes their data, and read by the demo seeder: a build
 * that seeds itself on first run must not quietly refill a wardrobe the user
 * has just emptied.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const DATA_DELETED_KEY = 'wardrobegenie.dataDeleted';

export async function wasDataDeleted(): Promise<boolean> {
  return (await AsyncStorage.getItem(DATA_DELETED_KEY)) === '1';
}

export async function markDataDeleted(): Promise<void> {
  await AsyncStorage.setItem(DATA_DELETED_KEY, '1');
}
