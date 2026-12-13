/**
 * Three ways to add clothes.
 *
 * Photos first, because it is the one that scales: a wardrobe is forty pieces
 * and nobody types forty forms. By hand is last but never hidden — it is the
 * only route that always works, and the one the other two fall back to.
 *
 * The photo route says plainly that photos stay on the phone. That is a real
 * property of this build, not reassurance: the detector runs here (see
 * `src/services/detection`), and the app has no upload path at all.
 */

import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { Icon, Screen, Text } from '@/components/ui';
import { detectorStatus } from '@/services/detection';
import { useAddStore } from '@/store/add-store';
import { showToast } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** The three methods' drawings, from the prototype. */
const METHOD_ART = {
  photos: { paths: ['M4 8h3l2-3h6l2 3h3v11H4z'], circle: true },
  tag: {
    paths: ['M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M17 8v8'],
    circle: false,
  },
  hand: { paths: ['M4 20l1-4L16 5l3 3L8 19z', 'M14 7l3 3'], circle: false },
} as const;

type MethodKind = keyof typeof METHOD_ART;

export default function AddMethodScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const reset = useAddStore((state) => state.reset);

  // Entering the chooser starts a new batch. Reaching review with pieces left
  // over from a batch the user abandoned last week would be baffling.
  useEffect(() => reset(), [reset]);

  const detector = detectorStatus();

  return (
    <Screen scroll underHeader contentStyle={styles.content}>
      <Steps />

      <Method
        kind="photos"
        main
        title={t('addItem.fromPhotos')}
        body={t('addItem.fromPhotosBody')}
        note={detector.available ? t('addItem.onThisPhone') : t('addItem.detectorOffNote')}
        onPress={() => router.push('/add/capture')}
      />

      <Method
        kind="tag"
        title={t('addItem.scanTag')}
        body={t('addItem.scanTagBody')}
        onPress={() =>
          showToast({
            message: t('common.comingSoon'),
            detail: t('addItem.scanTagSoon'),
          })
        }
      />

      <Method
        kind="hand"
        title={t('addItem.byHand')}
        body={t('addItem.byHandBody')}
        onPress={() => router.push('/garment/new')}
      />
    </Screen>
  );
}

/** Add photo → Check & save, with the current step filled in. */
function Steps() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.steps} accessibilityRole="header">
      <View style={styles.step}>
        <View style={[styles.stepNumber, { backgroundColor: colors.accent }]}>
          <Text variant="small" style={{ color: colors.onAccent }}>
            1
          </Text>
        </View>
        <Text variant="small" tone="accent">
          {t('addItem.stepPhoto')}
        </Text>
      </View>
      <View style={[styles.stepLine, { backgroundColor: colors.line }]} />
      <View style={styles.step}>
        <View style={[styles.stepNumber, styles.stepTodo, { borderColor: colors.line }]}>
          <Text variant="small" tone="muted">
            2
          </Text>
        </View>
        <Text variant="small" tone="muted">
          {t('addItem.stepCheck')}
        </Text>
      </View>
    </View>
  );
}

function Method({
  kind,
  main = false,
  title,
  body,
  note,
  onPress,
}: {
  kind: MethodKind;
  main?: boolean;
  title: string;
  body: string;
  note?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tint = {
    photos: { background: colors.accentSoft, stroke: colors.accent },
    tag: { background: colors.sponsored, stroke: colors.onSponsored },
    hand: { background: colors.surfaceSunken, stroke: colors.ink },
  }[kind];
  const art = METHOD_ART[kind];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.method,
        {
          backgroundColor: colors.surface,
          borderColor: main ? colors.accent : colors.line,
          borderWidth: main ? 2 : 1,
          // Keeps the content from shifting when the main option's border is
          // thicker than the others'.
          padding: main ? spacing.sm2 - 1 : spacing.sm2,
        },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.methodIcon, { backgroundColor: tint.background }]}>
        <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
          {art.paths.map((d) => (
            <Path
              key={d}
              d={d}
              stroke={tint.stroke}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {art.circle ? <Circle cx={12} cy={13} r={3.5} stroke={tint.stroke} strokeWidth={1.8} /> : null}
        </Svg>
      </View>

      <View style={styles.methodText}>
        <Text variant="bodyStrong" style={styles.methodTitle}>
          {title}
        </Text>
        <Text variant="caption" tone="muted">
          {body}
        </Text>
        {note ? (
          <Text variant="caption" tone="accent">
            {note}
          </Text>
        ) : null}
      </View>

      <Icon name="chevronEnd" size={18} color={colors.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm2 },
  pressed: { opacity: 0.8 },

  steps: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm2, marginBottom: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTodo: { borderWidth: 2 },
  stepLine: { flex: 1, height: 2, borderRadius: 1 },

  method: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md2,
    borderRadius: radius.lg,
  },
  methodIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  methodTitle: { fontSize: 16 },
});
