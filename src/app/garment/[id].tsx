/**
 * One garment: everything about it, editable in place.
 *
 * Reads its own row from SQLite by primary key rather than taking it from the
 * wardrobe store's list. The store's list is *filtered* — it holds whatever the
 * Clothes tab is currently showing — so a piece reached from a deep link, or
 * one that an edit pushes outside the active filter, would otherwise vanish
 * mid-edit. One indexed lookup is cheaper than that class of bug.
 *
 * Changes save themselves (see `useGarmentAutosave`). Deleting asks first and
 * is still undoable afterwards, which is what the guidelines require for an
 * action that destroys data.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  ChipGroup,
  EmptyState,
  Icon,
  Screen,
  SectionHeader,
  Text,
  ToggleRow,
  type ChipOption,
} from '@/components/ui';
import { getGarment } from '@/db/repositories/garments';
import type { Garment } from '@/db/types';
import { GarmentFields, type GarmentFieldsValue } from '@/features/clothes/GarmentFields';
import { useGarmentAutosave } from '@/features/clothes/useGarmentAutosave';
import { dayOffset, today } from '@/lib/dates';
import { showToast } from '@/store/toast-store';
import { useWardrobeStore } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; garment: Garment };

export default function GarmentDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    void getGarment(id).then((garment) => {
      if (!alive) return;
      setState(garment ? { status: 'ready', garment } : { status: 'missing' });
    });
    return () => {
      alive = false;
    };
  }, [id]);

  if (state.status === 'loading') {
    // Deliberately blank: the row arrives in a frame or two and a skeleton
    // that flashes is worse than a moment of the page background.
    return (
      <Screen>
        <View />
      </Screen>
    );
  }

  if (state.status === 'missing') {
    return (
      <Screen>
        <EmptyState
          title={t('garment.notFoundTitle')}
          body={t('garment.notFoundBody')}
          actionLabel={t('common.back')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  // Keyed on the id so that opening a different garment starts a fresh editor
  // with its own draft, rather than reusing the previous one's state.
  return <GarmentEditor key={state.garment.id} garment={state.garment} />;
}

/** Days offered as "back from the wash on". */
const LAUNDRY_OFFSETS = [0, 1, 3, 7] as const;

function GarmentEditor({ garment }: { garment: Garment }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const wear = useWardrobeStore((state) => state.wear);
  const removeGarment = useWardrobeStore((state) => state.removeGarment);
  const undoRemove = useWardrobeStore((state) => state.undoRemove);

  const { queue, flush } = useGarmentAutosave(garment.id);

  // The draft is this screen's truth while it is open. It starts from the row
  // that was read on mount and is written back as the user pauses.
  const [fields, setFields] = useState<GarmentFieldsValue>(() => toFields(garment));
  const [isFavourite, setIsFavourite] = useState(garment.isFavourite);
  const [inLaundry, setInLaundry] = useState(garment.inLaundry);
  const [laundryBackOn, setLaundryBackOn] = useState(garment.laundryBackOn);
  const [wornCount, setWornCount] = useState(garment.wornCount);
  const [lastWornAt, setLastWornAt] = useState(garment.lastWornAt);

  const change = (patch: Partial<GarmentFieldsValue>) => {
    setFields((current) => ({ ...current, ...patch }));
    queue(patch);
  };

  const toggleFavourite = () => {
    const next = !isFavourite;
    setIsFavourite(next);
    queue({ isFavourite: next });
    showToast({ message: next ? t('garment.favouriteOn') : t('garment.favouriteOff') });
  };

  const setLaundry = (next: boolean) => {
    setInLaundry(next);
    // Coming out of the wash clears the return date; leaving it behind would
    // make Genie skip the piece forever.
    const backOn = next ? (laundryBackOn ?? dayOffset(1)) : null;
    setLaundryBackOn(backOn);
    queue({ inLaundry: next, laundryBackOn: backOn });
  };

  const setBackOn = (day: string | null) => {
    if (!day) return;
    setLaundryBackOn(day);
    queue({ laundryBackOn: day });
  };

  const markWornToday = async () => {
    // Written through the store rather than queued: this changes the counters
    // the Dashboard reads, so it should land now, not in half a second.
    flush();
    await wear(garment.id);
    setWornCount((count) => count + 1);
    setLastWornAt(today());
    showToast({ message: t('garment.wornToast', { name: fields.name }) });
  };

  const confirmDelete = () => {
    Alert.alert(
      t('garment.deleteTitle', { name: fields.name }),
      t('garment.deleteBodyNoOutfits'),
      [
        { text: t('common.keepIt'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => void remove() },
      ],
    );
  };

  const remove = async () => {
    const snapshot = await removeGarment(garment.id);
    if (!snapshot) return;

    router.back();

    // The store has already re-counted by now, so the toast can say what is
    // left — and the Undo puts back the wear history too, not just the row.
    const remaining = useWardrobeStore.getState().stats?.total ?? 0;
    showToast({
      message: t('garment.deleted', { name: snapshot.garment.name }),
      detail: t('garment.remaining', { count: remaining }),
      actionLabel: t('common.undo'),
      onAction: () => undoRemove(snapshot),
    });
  };

  const laundryOptions: ChipOption<string>[] = LAUNDRY_OFFSETS.map((offset) => ({
    value: dayOffset(offset),
    label:
      offset === 0
        ? t('common.today')
        : offset === 1
          ? t('common.tomorrow')
          : t('garment.backInDays', { count: offset }),
  }));

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header">
          {fields.name}
        </Text>
        <Text variant="caption" tone="muted">
          {wornCount > 0
            ? `${t('garment.wornTimes', { count: wornCount })}${
                lastWornAt ? ` · ${t('garment.lastWorn', { date: lastWornAt })}` : ''
              }`
            : t('garment.neverWorn')}
        </Text>
      </View>

      <View style={styles.actions}>
        <Button
          label={t('garment.wearToday')}
          variant="secondary"
          onPress={() => void markWornToday()}
          icon={<Icon name="check" size={18} color={colors.accentDeep} />}
          style={styles.action}
        />
        <Button
          label={t('a11y.favourite')}
          variant={isFavourite ? 'primary' : 'secondary'}
          onPress={toggleFavourite}
          icon={
            <Icon
              name="heart"
              size={18}
              color={isFavourite ? colors.onAccent : colors.accentDeep}
            />
          }
          style={styles.action}
        />
      </View>

      <Card style={styles.card}>
        <ToggleRow
          title={t('garment.inLaundry')}
          subtitle={
            inLaundry && laundryBackOn
              ? t('garment.laundryOnHint', { when: laundryBackOn })
              : t('garment.laundryOffHint')
          }
          value={inLaundry}
          onValueChange={setLaundry}
        />
        {inLaundry ? (
          <ChipGroup
            label={t('garment.backIn')}
            options={laundryOptions}
            value={laundryBackOn}
            onChange={setBackOn}
            style={styles.laundryChips}
          />
        ) : null}
      </Card>

      <View style={styles.card}>
        <GarmentFields value={fields} onChange={change} />
      </View>

      <Text variant="caption" tone="muted" style={styles.autosave}>
        {t('garment.autosave')}
      </Text>

      <SectionHeader title={t('common.delete')} style={styles.card} />
      <Button
        label={t('common.delete')}
        variant="destructive"
        onPress={confirmDelete}
        fullWidth
      />
    </Screen>
  );
}

/** The stored row, reduced to just the fields the form owns. */
function toFields(garment: Garment): GarmentFieldsValue {
  return {
    name: garment.name,
    category: garment.category,
    type: garment.type,
    material: garment.material,
    pattern: garment.pattern,
    seasons: garment.seasons,
    parts: garment.parts,
    tags: garment.tags,
    notes: garment.notes,
    formality: garment.formality,
    warmth: garment.warmth,
  };
}

const styles = StyleSheet.create({
  header: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: { flex: 1 },
  card: { marginTop: spacing.lg },
  laundryChips: { marginTop: spacing.md },
  autosave: { paddingTop: spacing.md },
});
