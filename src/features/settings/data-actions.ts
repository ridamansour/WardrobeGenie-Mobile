/**
 * The heavier actions on Settings › History & data, kept out of the screen so
 * each one reads as a list of steps.
 */

import { File } from 'expo-file-system';
import { Share } from 'react-native';

import { deleteAllData, exportAllData, listPhotoUris } from '@/db/repositories/account-data';
import { clearOutfitHistory, pruneOutfitHistory } from '@/db/repositories/outfits';
import { markDataDeleted } from '@/lib/data-deleted';
import { dayOffset } from '@/lib/dates';
import { deleteAccountAndWishlist } from '@/services/firebase/account';
import { useHomeStore } from '@/store/home-store';
import { useOutfitsStore } from '@/store/outfits-store';
import { usePreferencesStore } from '@/store/preferences-store';
import { RETENTION_DAYS, type Retention } from '@/store/settings-types';
import { useTwinsStore } from '@/store/twins-store';
import { useWardrobeStore } from '@/store/wardrobe-store';

/** Re-reads every store that shows user data. */
async function reloadEverything(): Promise<void> {
  await Promise.all([
    useWardrobeStore.getState().load(),
    useHomeStore.getState().load(),
    useOutfitsStore.getState().load(),
    useTwinsStore.getState().load(),
  ]);
  if (useOutfitsStore.getState().historyStatus !== 'idle') {
    await useOutfitsStore.getState().loadHistory();
  }
}

/** Drops history older than the retention allows. Returns rows removed. */
export async function applyRetention(retention: Retention): Promise<number> {
  const days = RETENTION_DAYS[retention];
  if (days === null) return 0;
  const removed = await pruneOutfitHistory(dayOffset(-days));
  if (removed > 0 && useOutfitsStore.getState().historyStatus !== 'idle') {
    await useOutfitsStore.getState().loadHistory();
  }
  return removed;
}

export async function clearHistory(): Promise<number> {
  const removed = await clearOutfitHistory();
  if (useOutfitsStore.getState().historyStatus !== 'idle') {
    await useOutfitsStore.getState().loadHistory();
  }
  return removed;
}

/**
 * Hands every user table, as JSON text, to the phone's share sheet, where it
 * can be saved to files or sent. Photos are left out: they are files on this
 * phone, and the share sheet carries text.
 *
 * @returns false when the user closed the sheet without sharing.
 */
export async function shareExport(title: string): Promise<boolean> {
  const data = await exportAllData();
  const result = await Share.share({ title, message: JSON.stringify(data, null, 2) });
  return result.action === Share.sharedAction;
}

/** Deletes a file, ignoring one that is already gone or not ours. */
function removeFile(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A photo picked from the gallery may live outside the app's folders,
    // where it is the user's own file and not ours to remove.
  }
}

export type DeleteOutcome =
  /** Everything gone, including the account. */
  | 'done'
  /** This phone is clear, but Firebase wants a fresh sign-in first. */
  | 'accountNeedsSignIn'
  /** This phone is clear; the account could not be deleted. */
  | 'accountFailed';

/**
 * Removes everything: the wardrobe and its photos, outfits, history, plans,
 * twins, the try-on photo, every preference, the wishlist and the account.
 *
 * Local data goes first and unconditionally. If the account step then fails,
 * what the user asked for has still mostly happened, and the outcome says
 * exactly which part is left.
 */
export async function deleteEverything(): Promise<DeleteOutcome> {
  const photos = await listPhotoUris();
  const tryOnPhoto = usePreferencesStore.getState().tryOn.photoUri;

  await deleteAllData();
  for (const uri of photos) removeFile(uri);
  if (tryOnPhoto) removeFile(tryOnPhoto);

  await markDataDeleted();
  usePreferencesStore.getState().reset();
  await reloadEverything();

  try {
    await deleteAccountAndWishlist();
    return 'done';
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    return code === 'auth/requires-recent-login' ? 'accountNeedsSignIn' : 'accountFailed';
  }
}
