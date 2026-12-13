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

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  Button,
  ChipGroup,
  EmptyState,
  GarmentGlyph,
  Icon,
  Screen,
  Text,
  glyphForType,
  type ChipOption,
} from '@/components/ui';
import { getGarment } from '@/db/repositories/garments';
import type { Garment } from '@/db/types';
import { GarmentFields, type GarmentFieldsValue } from '@/features/clothes/GarmentFields';
import { useGarmentAutosave } from '@/features/clothes/useGarmentAutosave';
import { ConfirmSheet } from '@/features/settings/SettingsBlocks';
import { dayOffset, shortDate, today } from '@/lib/dates';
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
const LAUNDRY_OFFSETS = [1, 2, 3, 7] as const;

/** Height of the bottom action bar, above the safe area. */
const BAR_HEIGHT = 76;

function GarmentEditor({ garment }: { garment: Garment }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const wear = useWardrobeStore((state) => state.wear);
  const removeGarment = useWardrobeStore((state) => state.removeGarment);
  const undoRemove = useWardrobeStore((state) => state.undoRemove);

  const { queue, flush } = useGarmentAutosave(garment.id);
  const insets = useSafeAreaInsets();
  const { i18n } = useTranslation();
  const [confirming, setConfirming] = useState(false);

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

  const remove = async () => {
    setConfirming(false);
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
      offset === 1
        ? t('common.tomorrow')
        : offset === 7
          ? t('garment.backInWeek')
          : t('garment.backInDays', { count: offset }),
  }));

  const wornLabel =
    wornCount > 0
      ? lastWornAt
        ? t('garment.wornPill', {
            count: wornCount,
            date: shortDate(lastWornAt, i18n.language),
          })
        : t('garment.wornTimes', { count: wornCount })
      : t('garment.neverWorn');

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <Screen scroll bleed underHeader footerHeight={BAR_HEIGHT} style={styles.fill}>
        <View style={[styles.hero, { backgroundColor: colors.surfaceSunken }]}>
          {garment.imageUri ? (
            <Image
              source={{ uri: garment.imageUri }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessibilityLabel={fields.name}
            />
          ) : (
            <GarmentGlyph
              shape={glyphForType(fields.type)}
              color={garment.primaryColor ?? undefined}
              size={170}
            />
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
            style={[styles.roundButton, styles.backButton, { top: insets.top + spacing.sm }]}
          >
            <View style={styles.flipped}>
              <Icon name="chevronEnd" size={22} color="#1f2430" />
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: isFavourite }}
            accessibilityLabel={t('a11y.favourite')}
            onPress={toggleFavourite}
            style={[styles.roundButton, styles.favButton, { top: insets.top + spacing.sm }]}
          >
            <Icon name="heart" size={20} color={isFavourite ? colors.danger : '#1f2430'} />
          </Pressable>

          {inLaundry && laundryBackOn ? (
            <View style={[styles.pill, styles.pillStart, { backgroundColor: colors.accent }]}>
              <Text variant="caption" style={[styles.pillText, { color: colors.onAccent }]}>
                {t('garment.laundryPill', { date: shortDate(laundryBackOn, i18n.language) })}
              </Text>
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('garment.wornPillHint')}
            onPress={() => void markWornToday()}
            style={[styles.pill, styles.pillEnd, styles.pillLight]}
          >
            <Text variant="caption" style={[styles.pillText, styles.pillDark]}>
              {wornLabel}
            </Text>
          </Pressable>
        </View>

        <View style={styles.body}>
          <GarmentFields
            value={fields}
            onChange={change}
            afterDetails={
              <View style={[styles.laundry, { backgroundColor: colors.surface }]}>
                <View style={styles.laundryRow}>
                  <Icon name="laundry" size={24} color={colors.accentDeep} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{t('garment.inLaundry')}</Text>
                    <Text variant="caption" tone="muted">
                      {inLaundry && laundryBackOn
                        ? t('garment.laundryOnHint', {
                            when: shortDate(laundryBackOn, i18n.language),
                          })
                        : t('garment.laundryOffHint')}
                    </Text>
                  </View>
                  <Switch
                    value={inLaundry}
                    onValueChange={setLaundry}
                    trackColor={{ false: colors.surfaceSunken, true: colors.accent }}
                    thumbColor={colors.surface}
                    accessibilityLabel={t('garment.inLaundry')}
                  />
                </View>
                {inLaundry ? (
                  <ChipGroup
                    label={t('garment.backIn')}
                    options={laundryOptions}
                    value={laundryBackOn}
                    onChange={setBackOn}
                  />
                ) : null}
              </View>
            }
          />

          <Text variant="caption" tone="muted" center>
            {t('garment.autosave')}
          </Text>
        </View>
      </Screen>

      <View
        style={[
          styles.bar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.line,
            paddingBottom: insets.bottom + spacing.sm,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setConfirming(true)}
          style={({ pressed }) => [
            styles.deleteButton,
            { borderColor: colors.danger, backgroundColor: colors.surface },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text variant="button" tone="danger">
            {t('common.delete')}
          </Text>
        </Pressable>
        <Button
          label={t('garment.styleThis')}
          icon={<Icon name="genie" size={18} color={colors.onAccent} />}
          onPress={() => {
            flush();
            router.push({ pathname: '/style-item', params: { ids: garment.id } });
          }}
          style={styles.flex}
        />
      </View>

      <ConfirmSheet
        visible={confirming}
        destructive
        title={t('garment.deleteTitle', { name: fields.name })}
        body={t('garment.deleteBodyNoOutfits')}
        confirmLabel={t('common.delete')}
        onClose={() => setConfirming(false)}
        onConfirm={() => void remove()}
      />
    </View>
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
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  hero: { height: 300, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  roundButton: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: { left: spacing.md },
  favButton: { right: spacing.md },
  flipped: { transform: [{ scaleX: -1 }] },
  pill: {
    position: 'absolute',
    bottom: spacing.md2,
    borderRadius: 14,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  pillStart: { left: spacing.md2 },
  pillEnd: { right: spacing.md2 },
  pillLight: { backgroundColor: 'rgba(255,255,255,0.9)' },
  pillText: { fontSize: 12, fontWeight: '700' },
  pillDark: { color: '#1f2430' },
  body: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, gap: spacing.lg },
  laundry: { borderRadius: 16, padding: spacing.md, gap: spacing.sm2 },
  laundryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  deleteButton: {
    height: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
