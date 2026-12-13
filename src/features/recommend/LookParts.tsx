/**
 * The parts of a recommended look that Results and the look page share: the
 * piece tiles, the three metric bars, the one-line reason, and the actions.
 */

import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { Button, GarmentGlyph, Text, glyphForType } from '@/components/ui';
import type { Garment } from '@/db/types';
import type { RecommendedLook } from '@/services/recommend';
import type { LookState } from '@/store/recommend-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** A piece: its photo when there is one, its glyph in its colour otherwise. */
export function PieceTile({ piece, height = 96 }: { piece: Garment; height?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tile}>
      <View
        style={[
          styles.pic,
          { height, backgroundColor: colors.surfaceSunken, borderRadius: radius.sm },
        ]}
      >
        {piece.imageUri ? (
          <Image
            source={{ uri: piece.imageUri }}
            contentFit="cover"
            accessibilityIgnoresInvertColors
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <GarmentGlyph shape={glyphForType(piece.type)} color={piece.primaryColor ?? undefined} size={48} />
        )}
      </View>
      <Text variant="caption" tone="muted" numberOfLines={2}>
        {piece.name}
      </Text>
    </View>
  );
}

export type LookMetric = { id: 'style' | 'request' | 'colours'; label: string; value: number };

export function lookMetrics(look: RecommendedLook, t: TFunction): LookMetric[] {
  const all: (LookMetric | null)[] = [
    look.style === null ? null : { id: 'style', label: t('results.metric.style'), value: look.style },
    { id: 'request', label: t('results.metric.request'), value: look.relevance },
    { id: 'colours', label: t('results.metric.colours'), value: look.colours },
  ];
  return all.filter((metric): metric is LookMetric => metric !== null);
}

/** Says why, from whichever measure is strongest. */
export function lookReason(
  look: RecommendedLook,
  requestLabel: string,
  t: TFunction,
): string {
  const strongest = [...lookMetrics(look, t)].sort((a, b) => b.value - a.value)[0];
  if (strongest.id === 'style') return t('results.reason.style');
  if (strongest.id === 'colours') return t('results.reason.colours');
  return t('results.reason.request', { request: requestLabel });
}

export function MetricBars({ metrics }: { metrics: LookMetric[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.metrics}>
      {metrics.map((metric) => (
        <View key={metric.id} style={styles.metric}>
          {/* The number first and the label under it, so three labels side by
              side never have to share a line with their numbers and get cut. */}
          <Text variant="heading">{`${metric.value}%`}</Text>
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {metric.label}
          </Text>
          <View style={[styles.bar, { backgroundColor: colors.lineSoft }]}>
            <View
              style={[styles.barFill, { width: `${metric.value}%`, backgroundColor: colors.accent }]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Wear, Save, Not for me — or, once one is chosen, what happened and Undo. */
export function LookActions({
  state,
  onWear,
  onSave,
  onSkip,
  onUndo,
}: {
  state: LookState;
  onWear: () => Promise<void>;
  onSave: () => Promise<void>;
  onSkip: () => Promise<void>;
  onUndo: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);

  const guarded = (action: () => Promise<void>) => async () => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === 'open') {
    return (
      <View style={styles.actions}>
        <Button label={t('results.wear')} busy={busy} fullWidth onPress={guarded(onWear)} />
        <View style={styles.actionRow}>
          <Button label={t('results.save')} variant="secondary" onPress={guarded(onSave)} style={styles.flex} />
          <Button label={t('results.skip')} variant="text" onPress={guarded(onSkip)} style={styles.flex} />
        </View>
      </View>
    );
  }

  const message =
    state.kind === 'worn' ? t('results.worn') : state.kind === 'saved' ? t('results.saved') : t('results.skipped');

  return (
    <View style={[styles.status, { backgroundColor: colors.accentWash, borderRadius: radius.md }]}>
      <Text variant="body" style={styles.flex}>
        {message}
      </Text>
      <Button label={t('common.undo')} variant="secondary" compact onPress={guarded(onUndo)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tile: { flex: 1, gap: spacing.sm, minWidth: 0 },
  pic: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  metrics: { flexDirection: 'row', gap: spacing.lg },
  metric: { flex: 1, gap: spacing.xs, minWidth: 0 },
  bar: { height: 6, borderRadius: 999, overflow: 'hidden', marginTop: spacing.xs },
  barFill: { height: '100%', borderRadius: 999 },
  actions: { gap: spacing.sm },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
});
