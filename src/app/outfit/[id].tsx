/**
 * One saved outfit: what it is made of, why it holds together, and what you
 * can do with it.
 *
 * Reads its own rows by primary key rather than taking the outfit from the
 * Outfits store, whose list is whatever the tab is filtered to — an outfit
 * reached from Genie, from History or from a deep link is often not in it.
 *
 * The pieces are read as whole garments, not as the four fields a thumbnail
 * needs, because the questions this screen answers — have I worn this, is it
 * in the wash, when does it come back — live on the garment row.
 *
 * Two of the prototype's four "why it works" bars need a forecast and an
 * occasion, which only the recommendation service has. Rather than print a
 * number nobody computed, those slots ask what the wardrobe can answer; see
 * `outfit-score.ts`.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import {
  Button,
  Card,
  EmptyState,
  GarmentGlyph,
  glyphForType,
  Icon,
  Screen,
  ScoreRing,
  SectionHeader,
  Text,
} from '@/components/ui';
import { CATEGORY_OF_TYPE, tKey } from '@/constants/taxonomy';
import { getOutfit, listOutfitGarments } from '@/db/repositories/outfits';
import type { Garment, Outfit } from '@/db/types';
import { FlatLay } from '@/features/outfits/FlatLay';
import { scoreOutfit, type OutfitScore } from '@/features/outfits/outfit-score';
import { daysAgo, shortDate, today } from '@/lib/dates';
import { useOutfitsStore } from '@/store/outfits-store';
import { showToast } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

type LoadState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; outfit: Outfit; pieces: Garment[]; score: OutfitScore };

export default function OutfitDetailScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const wearOutfit = useOutfitsStore((store) => store.wearOutfit);
  const unsaveOutfit = useOutfitsStore((store) => store.unsaveOutfit);

  const load = useCallback(async () => {
    const [outfit, pieces] = await Promise.all([getOutfit(id), listOutfitGarments(id)]);
    return outfit ? { status: 'ready' as const, outfit, pieces, score: scoreOutfit(pieces) } : { status: 'missing' as const };
  }, [id]);

  useEffect(() => {
    let alive = true;
    void load().then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, [load]);

  if (state.status === 'loading') {
    return (
      <Screen scroll contentStyle={styles.content}>
        <Text variant="caption" tone="muted">
          {t('common.loading')}
        </Text>
      </Screen>
    );
  }

  if (state.status === 'missing') {
    return (
      <Screen contentStyle={styles.content}>
        <EmptyState
          title={t('outfitDetail.missingTitle')}
          body={t('outfitDetail.missingBody')}
          actionLabel={t('outfitDetail.backToOutfits')}
          onAction={() => router.replace('/outfits')}
        />
      </Screen>
    );
  }

  const { outfit, pieces, score } = state;
  const wornToday = outfit.lastWornAt === today();
  const board = outfit.boardName ?? t('outfits.noBoard');

  const wornLine =
    outfit.wornCount === 0
      ? t('outfits.neverWorn')
      : [
          t('outfits.wornTimes', { count: outfit.wornCount }),
          outfit.lastWornAt
            ? t('outfits.lastWorn', { when: shortDate(outfit.lastWornAt, i18n.language) })
            : null,
        ]
          .filter(Boolean)
          .join(' · ');

  const flatLayLabel = t('outfitDetail.flatLayOf', {
    name: outfit.name,
    pieces: pieces.map((piece) => piece.name.toLowerCase()).join(', '),
  });

  return (
    <Screen scroll contentStyle={styles.content}>
      <Text variant="caption" tone="muted">
        {t('outfitDetail.savedIn', { board })}
      </Text>

      <View>
        <FlatLay pieces={pieces} label={flatLayLabel} />
        <View style={styles.ring}>
          <ScoreRing
            percent={score.match}
            caption={t('outfitDetail.match')}
            label={t('outfitDetail.matchIs', { percent: score.match })}
          />
        </View>
      </View>

      <View style={styles.titleBlock}>
        <Text variant="title" accessibilityRole="header">
          {outfit.name}
        </Text>
        <Text variant="caption" tone={outfit.wornCount === 0 ? 'accent' : 'muted'}>
          {wornLine}
        </Text>
      </View>

      {/* The one thing that can stop you wearing this today, said before any
          of the analysis — it is the only part that is time-critical. */}
      {score.inLaundry.length > 0 ? (
        <Card size="lg" style={{ ...styles.notice, borderColor: colors.danger }}>
          <Icon name="laundry" size={20} color={colors.danger} />
          <View style={styles.flex}>
            <Text variant="bodyStrong" style={styles.noticeTitle}>
              {t('outfitDetail.inWashTitle', { count: score.inLaundry.length })}
            </Text>
            <Text variant="caption" tone="muted">
              {score.inLaundry
                .map((piece) =>
                  piece.laundryBackOn
                    ? t('outfitDetail.backOn', {
                        name: piece.name,
                        when: shortDate(piece.laundryBackOn, i18n.language),
                      })
                    : piece.name,
                )
                .join(' · ')}
            </Text>
          </View>
        </Card>
      ) : null}

      <SectionHeader
        title={t('outfitDetail.inThisOutfit', { count: pieces.length })}
      />

      <Card size="lg" padding={0}>
        {pieces.map((piece, index) => (
          <Pressable
            key={piece.id}
            accessibilityRole="button"
            accessibilityLabel={`${piece.name}. ${t(tKey.category(CATEGORY_OF_TYPE[piece.type]))}`}
            accessibilityHint={t('outfitDetail.openPieceHint')}
            onPress={() => router.push(`/garment/${piece.id}`)}
            style={[
              styles.pieceRow,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineSoft },
            ]}
          >
            {/* Two lines rather than an ellipsis: "Head & neck" is a real
                category name, and "Head & n…" tells the reader nothing. */}
            <Text variant="caption" tone="muted" style={styles.role} numberOfLines={2}>
              {t(tKey.category(CATEGORY_OF_TYPE[piece.type]))}
            </Text>

            <View style={[styles.mini, { backgroundColor: colors.surfaceSunken, borderRadius: radius.xs }]}>
              <GarmentGlyph
                shape={glyphForType(piece.type)}
                color={piece.primaryColor ?? undefined}
                size={28}
              />
            </View>

            <View style={styles.flex}>
              <Text variant="bodyStrong" numberOfLines={1} style={styles.pieceName}>
                {piece.name}
              </Text>
              <Text
                variant="caption"
                tone={piece.inLaundry ? 'danger' : 'muted'}
                numberOfLines={1}
              >
                {pieceNote(piece, t, i18n.language)}
              </Text>
            </View>

            <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
          </Pressable>
        ))}
      </Card>

      <SectionHeader
        title={t('outfitDetail.whyItWorks')}
        subtitle={t('outfitDetail.whyBasis')}
      />

      <Card size="lg" style={styles.metrics}>
        {score.metrics.map((metric) => (
          <View key={metric.id} style={styles.metric}>
            <View style={styles.metricHead}>
              <Text variant="caption" style={styles.flex}>
                {t(`outfitDetail.metric.${metric.id}`)}
              </Text>
              <Text variant="caption" tone="muted">{`${metric.value}%`}</Text>
            </View>

            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: metric.value }}
              accessibilityLabel={t(`outfitDetail.metric.${metric.id}`)}
              style={[styles.bar, { backgroundColor: colors.surfaceSunken }]}
            >
              <View
                style={[styles.barFill, { width: `${metric.value}%`, backgroundColor: colors.accent }]}
              />
            </View>

            <Text variant="caption" tone="muted">
              {t(`outfitDetail.note.${metric.id}`, metric.noteValues)}
            </Text>
          </View>
        ))}

        <View style={styles.swatches}>
          {pieces
            .filter((piece) => piece.primaryColor !== null)
            .map((piece) => (
              <View
                key={piece.id}
                // Decorative: every colour here is already named in the list
                // of pieces above, so repeating it would only add noise.
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[
                  styles.swatch,
                  { backgroundColor: piece.primaryColor ?? undefined, borderColor: colors.line },
                ]}
              />
            ))}
        </View>
      </Card>

      <View style={styles.actions}>
        <Button
          label={wornToday ? t('outfitDetail.wornToday') : t('outfits.wearToday')}
          fullWidth
          variant={wornToday ? 'secondary' : 'primary'}
          missingReason={wornToday ? t('outfitDetail.alreadyWornToday') : undefined}
          onPress={async () => {
            if (wornToday) return;
            await wearOutfit(outfit.id);
            setState(await load());
            showToast({ message: t('outfits.wornToast', { name: outfit.name }) });
          }}
        />

        <Button
          label={t('outfitDetail.remove')}
          variant="secondary"
          fullWidth
          onPress={async () => {
            await unsaveOutfit(outfit.id);
            showToast({
              message: t('outfitDetail.removedToast', { name: outfit.name }),
              detail: t('outfitDetail.removedDetail'),
            });
            router.back();
          }}
        />
      </View>
    </Screen>
  );
}

/** The one useful fact about a piece, in the context of wearing this look. */
function pieceNote(
  piece: Garment,
  t: TFunction,
  locale: string,
): string {
  if (piece.inLaundry) {
    return piece.laundryBackOn
      ? t('outfitDetail.inWashUntil', { when: shortDate(piece.laundryBackOn, locale) })
      : t('clothes.quickInLaundry');
  }
  if (piece.lastWornAt === null) return t('outfitDetail.neverWornPiece');

  const age = daysAgo(piece.lastWornAt);
  if (age > 21) return t('outfitDetail.notWornInWeeks', { count: Math.floor(age / 7) });
  return t('outfitDetail.wornTimesPiece', { count: piece.wornCount });
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },

  ring: { position: 'absolute', top: spacing.sm, right: spacing.sm },

  titleBlock: { gap: spacing.xxs },

  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm2, borderWidth: 1 },
  noticeTitle: { fontSize: 14 },

  pieceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    minHeight: MIN_TOUCH_TARGET + 20,
    paddingHorizontal: spacing.sm2,
    paddingVertical: spacing.xs2,
  },
  role: { width: 76, flexShrink: 0, fontWeight: '600' },
  mini: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  pieceName: { fontSize: 15 },

  metrics: { gap: spacing.md },
  metric: { gap: spacing.xs },
  metricHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  bar: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },

  swatches: { flexDirection: 'row', gap: spacing.xs2 },
  swatch: { width: 28, height: 28, borderRadius: radius.pill, borderWidth: 1 },

  actions: { gap: spacing.sm },
});
