/**
 * Style this item — build an outfit around one or more pieces the user owns.
 *
 * Laid out as the prototype lays it out: where the outfit is for, a live score
 * card, the pieces slot by slot, and one action at the bottom that changes
 * with the state — "Finish it" while a required slot is empty, then "Save" and
 * "Wear today".
 *
 * Everything here runs on the phone. The score is the same one the outfit
 * page shows; "Finish it" fills empty slots from the user's own clothes by
 * colour harmony (the API's measure, ported) and closeness to the occasion's
 * formality, skips anything in the wash, and obeys Settings › Outfit rules.
 * It is a fill-in, not the recommender — and the score says honestly how
 * well it worked.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Chip,
  GarmentGlyph,
  Icon,
  Label,
  Screen,
  ScoreRing,
  Sheet,
  Text,
  glyphForType,
} from '@/components/ui';
import { tKey, type CategoryId, type OccasionId } from '@/constants/taxonomy';
import type { Garment } from '@/db/types';
import { scoreOutfit } from '@/features/outfits/outfit-score';
import { harmonyScore } from '@/services/detection/colour';
import { usePreferencesStore } from '@/store/preferences-store';
import { useOutfitsStore } from '@/store/outfits-store';
import { useToastStore } from '@/store/toast-store';
import { useWholeWardrobe } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

/** Height of the bottom bar, above the safe area. */
const BAR_HEIGHT = 84;

type SlotId = 'top' | 'bottom' | 'shoes' | 'outer' | 'extra';

/** Each slot, the categories that fill it, and whether an outfit needs it. */
const SLOTS: { id: SlotId; categories: CategoryId[]; required: boolean }[] = [
  { id: 'top', categories: ['tops', 'onePiece'], required: true },
  { id: 'bottom', categories: ['bottoms'], required: true },
  { id: 'shoes', categories: ['shoes'], required: true },
  { id: 'outer', categories: ['outerwear'], required: false },
  { id: 'extra', categories: ['accessories', 'headNeck'], required: false },
];

const OCCASIONS: readonly OccasionId[] = ['casual', 'university', 'work', 'dateNight', 'formal'];

/** The formality each occasion asks for, on the garments' 0–100 scale. */
const TARGET_FORMALITY: Record<OccasionId, number> = {
  casual: 20,
  university: 30,
  work: 60,
  dateNight: 60,
  formal: 85,
  wedding: 85,
  sport: 10,
  travel: 25,
};

const slotOf = (garment: Garment): SlotId =>
  SLOTS.find((slot) => slot.categories.includes(garment.category))?.id ?? 'extra';

/** A one-piece fills the top and the bottom at once. */
const coversBottom = (pieces: Garment[]) => pieces.some((piece) => piece.category === 'onePiece');

function harmonyWith(candidate: Garment, chosen: Garment[]): number {
  const colours = [...chosen, candidate]
    .map((piece) => piece.primaryColor)
    .filter((hex): hex is string => hex !== null)
    .map((hex) => ({ hex, share: 1 }));
  return harmonyScore(colours);
}

export default function StyleItemScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { ids } = useLocalSearchParams<{ ids?: string }>();

  const wardrobe = useWholeWardrobe();
  const rules = usePreferencesStore((state) => state.outfitRules);
  const saveNewOutfit = useOutfitsStore((state) => state.saveNewOutfit);
  const wearOutfit = useOutfitsStore((state) => state.wearOutfit);
  const showToast = useToastStore((state) => state.show);

  const pinnedIds = useMemo(() => (ids ?? '').split(',').filter(Boolean), [ids]);
  const [chosenIds, setChosenIds] = useState<string[]>(pinnedIds);
  const [addedByGenie, setAddedByGenie] = useState<string[]>([]);
  const [occasion, setOccasion] = useState<OccasionId>('casual');
  const [picking, setPicking] = useState<SlotId | null>(null);
  const [busy, setBusy] = useState(false);

  const byId = useMemo(() => new Map(wardrobe.map((piece) => [piece.id, piece])), [wardrobe]);
  const chosen = chosenIds.map((id) => byId.get(id)).filter((piece): piece is Garment => !!piece);
  const pinned = chosen.filter((piece) => pinnedIds.includes(piece.id));
  const lead = pinned[0] ?? chosen[0];

  const filled = (slot: SlotId) =>
    chosen.some((piece) => slotOf(piece) === slot) || (slot === 'bottom' && coversBottom(chosen));
  const missing = SLOTS.filter((slot) => slot.required && !filled(slot.id));
  const complete = missing.length === 0;
  const score = scoreOutfit(chosen);

  /** Pieces that could go in a slot, best colour match first. */
  const candidates = (slot: SlotId) => {
    const others = chosen.filter((piece) => slotOf(piece) !== slot);
    return wardrobe
      .filter((piece) => SLOTS.find((s) => s.id === slot)?.categories.includes(piece.category))
      .filter((piece) => rules[piece.type] !== 'never')
      .sort((a, b) => harmonyWith(b, others) - harmonyWith(a, others));
  };

  /** Fills each empty required slot with the best-scoring piece. */
  const finish = () => {
    const next = [...chosen];
    const added: string[] = [];
    const target = TARGET_FORMALITY[occasion];
    const pickFor = (slot: SlotId) => {
      const options = wardrobe
        .filter((piece) => SLOTS.find((s) => s.id === slot)?.categories.includes(piece.category))
        .filter((piece) => !piece.inLaundry && rules[piece.type] !== 'never')
        .filter((piece) => !next.some((already) => already.id === piece.id));
      let best: Garment | null = null;
      let bestScore = -Infinity;
      for (const piece of options) {
        const value =
          harmonyWith(piece, next) * 0.6 + (1 - Math.abs(piece.formality - target) / 100) * 0.4;
        if (value > bestScore) {
          bestScore = value;
          best = piece;
        }
      }
      return best;
    };

    // "Always" rules first, so the slots fill around them.
    for (const piece of wardrobe) {
      if (rules[piece.type] === 'always' && !piece.inLaundry && !next.some((p) => p.id === piece.id)) {
        if (!next.some((p) => p.type === piece.type)) {
          next.push(piece);
          added.push(piece.id);
        }
      }
    }
    for (const slot of SLOTS) {
      if (!slot.required) continue;
      const has =
        next.some((piece) => slotOf(piece) === slot.id) ||
        (slot.id === 'bottom' && coversBottom(next));
      if (has) continue;
      const piece = pickFor(slot.id);
      if (piece) {
        next.push(piece);
        added.push(piece.id);
      }
    }

    if (added.length === 0) {
      showToast({ message: t('styleItem.nothingToAdd') });
      return;
    }
    setChosenIds(next.map((piece) => piece.id));
    setAddedByGenie((list) => [...list, ...added]);
  };

  const choose = (slot: SlotId, piece: Garment) => {
    setChosenIds((list) => [
      ...list.filter((id) => {
        const current = byId.get(id);
        return !current || slotOf(current) !== slot || pinnedIds.includes(id);
      }),
      piece.id,
    ]);
    setAddedByGenie((list) => list.filter((id) => id !== piece.id));
    setPicking(null);
  };

  const removePiece = (id: string) => setChosenIds((list) => list.filter((x) => x !== id));

  const outfitName = lead ? t('styleItem.outfitName', { name: lead.name }) : t('styleItem.title');

  const save = async (wear: boolean) => {
    setBusy(true);
    try {
      const outfit = await saveNewOutfit(outfitName, chosenIds);
      if (wear) await wearOutfit(outfit.id);
      showToast({
        message: wear
          ? t('styleItem.wornToast', { name: outfit.name })
          : t('styleItem.savedToast', { name: outfit.name }),
        actionLabel: t('common.view'),
        onAction: () => router.push(`/outfit/${outfit.id}`),
      });
      router.back();
    } finally {
      setBusy(false);
    }
  };

  const verdict = !complete
    ? t('styleItem.needs', {
        pieces: missing.map((slot) => t(`styleItem.slot_${slot.id}`).toLowerCase()).join(', '),
      })
    : score.match >= 80
      ? t('styleItem.verdictGreat')
      : score.match >= 60
        ? t('styleItem.verdictGood')
        : t('styleItem.verdictOkay');

  if (!lead) {
    return (
      <Screen underHeader>
        <Text variant="body" tone="muted">
          {t('styleItem.nothingChosen')}
        </Text>
      </Screen>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Screen scroll footerHeight={BAR_HEIGHT} contentStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={styles.back}
        >
          <View style={styles.flipped}>
            <Icon name="chevronEnd" size={22} color={colors.ink} />
          </View>
        </Pressable>

        <View style={styles.titleBlock}>
          <Text variant="display" accessibilityRole="header">
            {pinned.length > 1
              ? t('styleItem.titleMany', { count: pinned.length })
              : t('styleItem.titleOne', { name: lead.name })}
          </Text>
          <Text variant="body" tone="muted">
            {t('styleItem.subtitle')}
          </Text>
        </View>

        <View style={styles.section}>
          <Label>{t('styleItem.whereTo')}</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {OCCASIONS.map((value) => (
              <Chip
                key={value}
                label={t(`occasions.${value}`)}
                selected={occasion === value}
                onPress={() => setOccasion(value)}
              />
            ))}
          </ScrollView>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.scoreRow}>
            <ScoreRing
              percent={complete ? score.match : 0}
              size={64}
              caption={t('twins.match')}
              label={t('twins.matchLabel', { percent: complete ? score.match : 0 })}
            />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{verdict}</Text>
              <Text variant="caption" tone="muted">
                {complete ? t('styleItem.scoreBasis') : t('styleItem.finishHint')}
              </Text>
            </View>
          </View>
          {complete ? (
            <View style={styles.metrics}>
              {score.metrics
                .filter((metric) => metric.id !== 'wardrobeFit')
                .map((metric) => (
                  <View key={metric.id} style={styles.metric}>
                    <View style={styles.metricHead}>
                      <Text variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
                        {t(`outfitDetail.metric.${metric.id}`)}
                      </Text>
                      <Text variant="caption" style={styles.bold}>
                        {`${metric.value}%`}
                      </Text>
                    </View>
                    <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
                      <View
                        style={[
                          styles.trackFill,
                          { width: `${metric.value}%`, backgroundColor: colors.accent },
                        ]}
                      />
                    </View>
                  </View>
                ))}
            </View>
          ) : null}
        </View>

        <View style={[styles.card, styles.pieces, { backgroundColor: colors.surface }]}>
          <Text variant="bodyStrong" style={styles.piecesHead}>
            {t('styleItem.pieces', { count: chosen.length })}
          </Text>
          {SLOTS.map((slot) => {
            const inSlot = chosen.filter((piece) => slotOf(piece) === slot.id);
            const coveredByDress = slot.id === 'bottom' && coversBottom(chosen) && inSlot.length === 0;
            return (
              <View key={slot.id} style={[styles.slot, { borderTopColor: colors.lineSoft }]}>
                <View style={styles.slotHead}>
                  <Text variant="small">{t(`styleItem.slot_${slot.id}`)}</Text>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: slot.required ? colors.accentWash : colors.surfaceSunken },
                    ]}
                  >
                    <Text
                      variant="caption"
                      style={[styles.badgeText, { color: slot.required ? colors.accentDeep : colors.inkMuted }]}
                    >
                      {slot.required ? t('addItem.required') : t('styleItem.optional')}
                    </Text>
                  </View>
                </View>
                {inSlot.map((piece) => {
                  const isPinned = pinnedIds.includes(piece.id);
                  return (
                    <View key={piece.id} style={styles.piece}>
                      <View style={[styles.mini, { backgroundColor: colors.surfaceSunken }]}>
                        <GarmentGlyph
                          shape={glyphForType(piece.type)}
                          color={piece.primaryColor ?? undefined}
                          size={32}
                        />
                      </View>
                      <View style={styles.flex}>
                        <Text variant="bodyStrong" numberOfLines={1}>
                          {piece.name}
                        </Text>
                        <Text variant="caption" tone="muted">
                          {[
                            t(tKey.type(piece.type)),
                            isPinned
                              ? t('styleItem.yourPick')
                              : addedByGenie.includes(piece.id)
                                ? t('styleItem.genieAdded')
                                : null,
                            piece.inLaundry ? t('styleItem.inWash') : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>
                      {!isPinned ? (
                        <>
                          <Button
                            variant="text"
                            compact
                            label={t('common.change')}
                            onPress={() => setPicking(slot.id)}
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('styleItem.removePiece', { name: piece.name })}
                            onPress={() => removePiece(piece.id)}
                            style={styles.iconButton}
                          >
                            <Icon name="close" size={18} color={colors.inkMuted} />
                          </Pressable>
                        </>
                      ) : null}
                    </View>
                  );
                })}
                {coveredByDress ? (
                  <Text variant="caption" tone="muted">
                    {t('styleItem.coveredByDress')}
                  </Text>
                ) : inSlot.length === 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPicking(slot.id)}
                    style={[styles.add, { borderColor: colors.line }]}
                  >
                    <Icon name="plus" size={18} color={colors.accentDeep} />
                    <Text variant="small" tone="accent">
                      {t('styleItem.addSlot', { slot: t(`styleItem.slot_${slot.id}`).toLowerCase() })}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/settings/outfit-rules')}
            style={[styles.rulesLink, { borderTopColor: colors.lineSoft }]}
          >
            <Text variant="small" tone="accent" style={styles.flex}>
              {t('styleItem.mustHaves')}
            </Text>
            <Icon name="chevronEnd" size={16} color={colors.accentDeep} />
          </Pressable>
        </View>
      </Screen>

      <View
        style={[
          styles.bar,
          { backgroundColor: colors.surface, borderTopColor: colors.line, paddingBottom: insets.bottom + spacing.sm },
        ]}
      >
        {complete ? (
          <View style={styles.row}>
            <Button
              variant="secondary"
              label={t('styleItem.save')}
              busy={busy}
              onPress={() => void save(false)}
            />
            <Button
              label={t('styleItem.wearToday')}
              busy={busy}
              onPress={() => void save(true)}
              style={styles.flex}
            />
          </View>
        ) : (
          <Button
            fullWidth
            label={t('styleItem.finish')}
            icon={<Icon name="genie" size={18} color={colors.onAccent} />}
            onPress={finish}
          />
        )}
      </View>

      <Sheet
        visible={picking !== null}
        onClose={() => setPicking(null)}
        title={picking ? t('styleItem.pickTitle', { slot: t(`styleItem.slot_${picking}`).toLowerCase() }) : ''}
      >
        {picking && candidates(picking).length === 0 ? (
          <Text variant="body" tone="muted">
            {t('styleItem.noneOfType')}
          </Text>
        ) : null}
        {picking
          ? candidates(picking).map((piece) => {
              const on = chosenIds.includes(piece.id);
              return (
                <Pressable
                  key={piece.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => choose(picking, piece)}
                  style={styles.choice}
                >
                  <View style={[styles.mini, styles.miniLarge, { backgroundColor: colors.surfaceSunken }]}>
                    <GarmentGlyph shape={glyphForType(piece.type)} color={piece.primaryColor ?? undefined} size={36} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{piece.name}</Text>
                    <Text variant="caption" tone={piece.inLaundry ? 'danger' : 'muted'}>
                      {piece.inLaundry ? t('styleItem.inWash') : t(tKey.type(piece.type))}
                    </Text>
                  </View>
                  {on ? <Icon name="check" size={20} color={colors.accentDeep} /> : null}
                </Pressable>
              );
            })
          : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '700' },
  content: { gap: spacing.md },
  back: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, justifyContent: 'center', marginStart: -spacing.sm },
  flipped: { transform: [{ scaleX: -1 }] },
  titleBlock: { gap: spacing.xs },
  section: { gap: spacing.xs2 },
  row: { flexDirection: 'row', gap: spacing.sm },
  card: { borderRadius: radius.md, padding: spacing.md2, gap: spacing.sm2 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  metrics: { flexDirection: 'row', gap: spacing.sm2 },
  metric: { flex: 1, gap: spacing.xs, minWidth: 0 },
  metricHead: { flexDirection: 'row', gap: spacing.xs },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 3 },
  pieces: { paddingHorizontal: 0, paddingBottom: 0, gap: 0 },
  piecesHead: { paddingHorizontal: spacing.md2, paddingBottom: spacing.sm },
  slot: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md2,
    paddingVertical: spacing.sm2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  slotHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { borderRadius: 10, paddingHorizontal: spacing.sm, paddingVertical: 1 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  piece: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm2 },
  mini: { width: 44, height: 44, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  miniLarge: { width: 48, height: 48 },
  iconButton: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  rulesLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  choice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60 },
});
