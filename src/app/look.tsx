/**
 * One recommended look, opened from Results — the counterpart of a saved
 * outfit's page, for a look that may not be saved yet.
 *
 * It reads the look from the recommend store by its place in the results, so
 * it shows exactly what Results showed, and acting here (wear, save, not for
 * me, undo) moves the same History row Results moves.
 *
 * The three bars carry what each number was computed from, since all three
 * are the phone's own: the stylist against the user's saved looks, CLIP's
 * reading of the request, and the colour harmony measure the API uses.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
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
import { FlatLay } from '@/features/outfits/FlatLay';
import { LookActions, MetricBars, lookMetrics, lookReason } from '@/features/recommend/LookParts';
import { useRecommendStore } from '@/store/recommend-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { Image } from 'expo-image';

export default function LookScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { index: indexParam } = useLocalSearchParams<{ index: string }>();
  const index = Number(indexParam);

  const result = useRecommendStore((state) => state.result);
  const name = useRecommendStore((state) => state.names[index]);
  const lookState = useRecommendStore((state) => state.states[index]) ?? { kind: 'open' as const };
  const requestLabel = useRecommendStore((state) => state.requestLabel);
  const wear = useRecommendStore((state) => state.wear);
  const save = useRecommendStore((state) => state.save);
  const skip = useRecommendStore((state) => state.skip);
  const undo = useRecommendStore((state) => state.undo);

  const look = result?.ok ? result.looks[index] : undefined;

  if (!look) {
    return (
      <Screen>
        <EmptyState
          title={t('look.missingTitle')}
          body={t('look.missingBody')}
          actionLabel={t('results.change')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  const metrics = lookMetrics(look, t);
  const notes: Record<string, string> = {
    style: t('look.note.style'),
    request: t('look.note.request', { request: requestLabel }),
    colours: t('look.note.colours'),
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.titleRow}>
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
        <Text variant="caption" tone="muted" style={styles.flex} numberOfLines={1}>
          {t('look.for', { request: requestLabel })}
        </Text>
      </View>

      <View>
        <FlatLay
          pieces={look.pieces}
          label={t('outfitDetail.flatLayOf', {
            name,
            pieces: look.pieces.map((piece) => piece.name.toLowerCase()).join(', '),
          })}
        />
        <View style={styles.ring}>
          <ScoreRing
            percent={look.match}
            caption={t('results.match')}
            label={t('results.matchLabel', { value: look.match })}
          />
        </View>
      </View>

      <View style={styles.titleBlock}>
        <Text variant="title" accessibilityRole="header">
          {name}
        </Text>
        <Text variant="body" tone="muted">
          {lookReason(look, requestLabel, t)}
        </Text>
      </View>

      <LookActions
        state={lookState}
        onWear={() => wear(index)}
        onSave={() => save(index)}
        onSkip={() => skip(index)}
        onUndo={() => undo(index)}
      />

      <SectionHeader title={t('outfitDetail.inThisOutfit', { count: look.pieces.length })} />

      <Card size="lg" padding={0}>
        {look.pieces.map((piece, position) => (
          <Pressable
            key={piece.id}
            accessibilityRole="button"
            accessibilityLabel={`${piece.name}. ${t(tKey.category(CATEGORY_OF_TYPE[piece.type]))}`}
            accessibilityHint={t('outfitDetail.openPieceHint')}
            onPress={() => router.push(`/garment/${piece.id}`)}
            style={[
              styles.pieceRow,
              position > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineSoft },
            ]}
          >
            <View style={[styles.mini, { backgroundColor: colors.surfaceSunken, borderRadius: radius.xs }]}>
              {piece.imageUri ? (
                <Image source={{ uri: piece.imageUri }} contentFit="cover" style={StyleSheet.absoluteFill} />
              ) : (
                <GarmentGlyph shape={glyphForType(piece.type)} color={piece.primaryColor ?? undefined} size={30} />
              )}
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {piece.name}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {t(tKey.category(CATEGORY_OF_TYPE[piece.type]))}
              </Text>
            </View>
            <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
          </Pressable>
        ))}
      </Card>

      <SectionHeader title={t('outfitDetail.whyItWorks')} subtitle={t('look.basis')} />

      <Card size="lg" padding={spacing.lg} style={styles.why}>
        <MetricBars metrics={metrics} />
        {metrics.map((metric) => (
          <View key={metric.id} style={styles.noteRow}>
            <Text variant="small">{metric.label}</Text>
            <Text variant="caption" tone="muted">
              {notes[metric.id]}
            </Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  content: { gap: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingTop: spacing.md },
  back: { width: 44, height: 44, marginStart: -spacing.sm, alignItems: 'center', justifyContent: 'center' },
  flipped: { transform: [{ scaleX: -1 }] },
  ring: { position: 'absolute', top: spacing.sm, right: spacing.sm },
  titleBlock: { gap: spacing.xs },
  pieceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET + 20,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  mini: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  why: { gap: spacing.lg },
  noteRow: { gap: spacing.xxs },
});
