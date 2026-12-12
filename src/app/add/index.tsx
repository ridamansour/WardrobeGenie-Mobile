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
import { useTranslation } from 'react-i18next';

import { Card, Icon, Screen, Text, type IconName } from '@/components/ui';
import { detectorStatus } from '@/services/detection';
import { useAddStore } from '@/store/add-store';
import { showToast } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export default function AddMethodScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const reset = useAddStore((state) => state.reset);

  // Entering the chooser starts a new batch. Reaching review with pieces left
  // over from a batch the user abandoned last week would be baffling.
  useEffect(() => reset(), [reset]);

  const detector = detectorStatus();

  return (
    <Screen scroll contentStyle={styles.content}>
      <Steps />

      <Method
        icon="camera"
        title={t('addItem.fromPhotos')}
        body={t('addItem.fromPhotosBody')}
        note={detector.available ? t('addItem.onThisPhone') : t('addItem.detectorOffNote')}
        onPress={() => router.push('/add/capture')}
      />

      <Method
        icon="clipboardCheck"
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
        icon="clothes"
        title={t('addItem.byHand')}
        body={t('addItem.byHandBody')}
        onPress={() => router.push('/garment/new')}
      />
    </Screen>
  );
}

/** "1 Add photo → 2 Check & save", as the prototype heads the flow. */
function Steps() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.steps} accessibilityRole="header">
      {[t('addItem.stepPhoto'), t('addItem.stepCheck')].map((label, index) => (
        <View key={label} style={styles.step}>
          <View
            style={[
              styles.stepNumber,
              {
                backgroundColor: index === 0 ? colors.accent : colors.surfaceSunken,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Text variant="caption" style={{ color: index === 0 ? colors.onAccent : colors.inkMuted }}>
              {index + 1}
            </Text>
          </View>
          <Text variant="caption" tone={index === 0 ? 'ink' : 'muted'}>
            {label}
          </Text>
          {index === 0 ? <View style={[styles.stepLine, { backgroundColor: colors.line }]} /> : null}
        </View>
      ))}
    </View>
  );
}

function Method({
  icon,
  title,
  body,
  note,
  onPress,
}: {
  icon: IconName;
  title: string;
  body: string;
  note?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${body}`} onPress={onPress}>
      <Card size="lg" style={styles.method}>
        <View style={[styles.methodIcon, { backgroundColor: colors.accentWash, borderRadius: radius.sm }]}>
          <Icon name={icon} size={22} color={colors.accentDeep} />
        </View>

        <View style={styles.methodText}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="caption" tone="muted">
            {body}
          </Text>
          {note ? (
            <Text variant="caption" tone="accent">
              {note}
            </Text>
          ) : null}
        </View>

        <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm2 },

  steps: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stepNumber: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  stepLine: { width: 24, height: 1, marginHorizontal: spacing.xs },

  method: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm2 },
  methodIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  methodText: { flex: 1, minWidth: 0, gap: spacing.xxs },
});
