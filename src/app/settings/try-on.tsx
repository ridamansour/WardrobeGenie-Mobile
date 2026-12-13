/**
 * Settings › Try-on — the photo try-on is made from, and how it looks.
 *
 * The photo is real: it is taken or picked here, copied into the app's own
 * documents folder (the picker's copy lives in a cache the system may clear),
 * and deleted from there when the user deletes it. It never leaves the phone.
 *
 * Try-on itself is drawn by the service, which is not connected yet; the page
 * says so once rather than on every control.
 */

import { Image } from 'expo-image';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  Icon,
  ListGroup,
  ListRow,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  ToggleRow,
} from '@/components/ui';
import { ConfirmSheet, InsightCard, SettingsGroup } from '@/features/settings/SettingsBlocks';
import { nowInstant } from '@/lib/dates';
import { usePreferencesStore } from '@/store/preferences-store';
import {
  BACKGROUNDS,
  BODY_SHAPES,
  SIZE_PREVIEWS,
  type BodyShape,
  type TryOnSettings,
} from '@/store/settings-types';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * The silhouettes, from the prototype: one outline per shape on a 24×40 grid,
 * so the choice is made by looking rather than by reading a definition.
 * "Skip" has only the head.
 */
const BODY_PATHS: Record<BodyShape, string> = {
  hourglass: 'M6.0 7 L18.0 7 L15.6 19 L18.0 28 L15.7 38 L8.3 38 L6.0 28 L8.4 19 Z',
  pear: 'M7.4 7 L16.6 7 L16.0 19 L19.2 28 L16.5 38 L7.5 38 L4.8 28 L8.0 19 Z',
  invertedTriangle: 'M4.6 7 L19.4 7 L16.6 19 L16.6 28 L14.9 38 L9.1 38 L7.4 28 L7.4 19 Z',
  rectangle: 'M6.4 7 L17.6 7 L17.1 19 L17.6 28 L15.5 38 L8.5 38 L6.4 28 L6.9 19 Z',
  apple: 'M6.4 7 L17.6 7 L19.0 19 L17.6 28 L15.5 38 L8.5 38 L6.4 28 L5.0 19 Z',
  unsaid: '',
};

function BodyFigure({ shape }: { shape: BodyShape }) {
  const { colors } = useTheme();
  return (
    <Svg width={36} height={56} viewBox="0 0 24 40">
      <Circle cx={12} cy={3.2} r={2.6} fill={colors.line} />
      {BODY_PATHS[shape] ? (
        <Path
          d={BODY_PATHS[shape]}
          fill={colors.line}
          stroke={colors.inkMuted}
          strokeWidth={0.6}
          strokeLinejoin="round"
        />
      ) : null}
    </Svg>
  );
}

/** The figure the prototype shows where the photo will go. */
function PhotoPlaceholder() {
  const { colors } = useTheme();
  return (
    <Svg width={60} height={112} viewBox="0 0 120 220">
      <Circle cx={60} cy={26} r={15} fill="#c9a587" />
      <Path d="M38 52q22-12 44 0l6 72H32z" fill="#f4f2ee" stroke={colors.ink} strokeWidth={1} />
      <Path
        d="M36 124h48l-4 82H66l-6-58-6 58H40z"
        fill="#3b5b8c"
        stroke={colors.ink}
        strokeWidth={1}
      />
    </Svg>
  );
}

/** Deletes a file the app owns, ignoring one that is already gone. */
function removeFile(uri: string | null): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone, or never ours: nothing to clean up.
  }
}

export default function TryOnSettingsScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const tryOn = usePreferencesStore((state) => state.tryOn);
  const update = usePreferencesStore((state) => state.update);
  const showToast = useToastStore((state) => state.show);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [height, setHeight] = useState(tryOn.heightCm ? String(tryOn.heightCm) : '');

  const set = (patch: Partial<TryOnSettings>) => update('tryOn', patch);

  /** Copies a picked photo into the app's folder and makes it the photo. */
  const keep = async (sourceUri: string) => {
    try {
      // A new name each time, so an image cache keyed on the path cannot show
      // the old photo under the new one.
      const destination = new File(Paths.document, `tryon-${Date.now()}.jpg`);
      await new File(sourceUri).copy(destination);
      removeFile(tryOn.photoUri);
      set({ photoUri: destination.uri, photoUpdatedAt: nowInstant() });
      showToast({ message: t('tryOnSettings.photoSaved') });
    } catch {
      showToast({ message: t('tryOnSettings.photoFailed'), tone: 'error' });
    }
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showToast({ message: t('tryOnSettings.needsCamera') });
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!result.canceled && result.assets[0]) await keep(result.assets[0].uri);
  };

  const uploadPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast({ message: t('tryOnSettings.needsLibrary') });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) await keep(result.assets[0].uri);
  };

  const updated = tryOn.photoUpdatedAt
    ? new Date(tryOn.photoUpdatedAt).toLocaleDateString(i18n.language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <Screen scroll underHeader>
      <InsightCard icon="tryOn">{t('tryOnSettings.intro')}</InsightCard>

      <SettingsGroup label={t('tryOnSettings.photo')}>
        <Card style={styles.photoCard}>
          <View
            style={[styles.photo, { backgroundColor: colors.surfaceSunken, borderRadius: radius.sm }]}
          >
            {tryOn.photoUri ? (
              <Image
                source={{ uri: tryOn.photoUri }}
                style={styles.photoImage}
                contentFit="cover"
                accessibilityLabel={t('tryOnSettings.yourPhoto')}
              />
            ) : (
              <PhotoPlaceholder />
            )}
          </View>
          <View style={styles.photoText}>
            <Text variant="body">
              {updated
                ? t('tryOnSettings.photoUpdated', { date: updated })
                : t('tryOnSettings.noPhoto')}
            </Text>
            <View style={styles.photoButtons}>
              <Button
                compact
                label={tryOn.photoUri ? t('tryOnSettings.retake') : t('tryOnSettings.take')}
                onPress={() => void takePhoto()}
              />
              <Button
                compact
                variant="secondary"
                label={t('tryOnSettings.upload')}
                onPress={() => void uploadPhoto()}
              />
            </View>
          </View>
        </Card>
        <Card style={styles.tips}>
          <Text variant="bodyStrong">{t('tryOnSettings.tipsTitle')}</Text>
          {(['tipFacing', 'tipWall', 'tipFitted'] as const).map((key) => (
            <View key={key} style={styles.tip}>
              <Icon name="check" size={16} color={colors.accentDeep} />
              <Text variant="caption" style={styles.flex}>
                {t(`tryOnSettings.${key}`)}
              </Text>
            </View>
          ))}
        </Card>
        {tryOn.photoUri ? (
          <ListGroup>
            <ListRow
              title={t('tryOnSettings.deletePhoto')}
              destructive
              onPress={() => setConfirmDelete(true)}
            />
          </ListGroup>
        ) : null}
        <Text variant="caption" tone="muted">
          {t('tryOnSettings.staysOnPhone')}
        </Text>
      </SettingsGroup>

      <SettingsGroup label={t('tryOnSettings.fit')}>
        <Card style={styles.card}>
          <TextField
            label={t('tryOnSettings.height')}
            hint={t('tryOnSettings.heightHint')}
            value={height}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="168"
            onChangeText={(text) => {
              const digits = text.replace(/[^0-9]/g, '');
              setHeight(digits);
              const cm = Number(digits);
              // Only a plausible height is kept; anything else clears it.
              set({ heightCm: cm >= 100 && cm <= 230 ? cm : null });
            }}
          />
          <Text variant="bodyStrong">{t('tryOnSettings.bodyShape')}</Text>
          <Text variant="caption" tone="muted">
            {t('tryOnSettings.bodyShapeHint')}
          </Text>
        </Card>
        <View accessibilityRole="radiogroup" style={styles.shapeGrid}>
          {BODY_SHAPES.map((shape) => {
            const on = tryOn.bodyShape === shape;
            return (
              <Pressable
                key={shape}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${t(`tryOnSettings.shape_${shape}`)}, ${t(`tryOnSettings.shapeHint_${shape}`)}`}
                onPress={() => set({ bodyShape: shape })}
                style={[
                  styles.shape,
                  {
                    backgroundColor: on ? colors.accentWash : colors.surface,
                    borderColor: on ? colors.accent : colors.line,
                    borderWidth: on ? 2 : 1,
                  },
                ]}
              >
                <BodyFigure shape={shape} />
                <Text variant="small" center style={styles.shapeLabel}>
                  {t(`tryOnSettings.shape_${shape}`)}
                </Text>
                <Text variant="caption" tone="muted" center style={styles.shapeHint}>
                  {t(`tryOnSettings.shapeHint_${shape}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text variant="caption" tone="muted">
          {t('tryOnSettings.shapeNotSure')}
        </Text>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('tryOnSettings.showIn')}</Text>
          <Text variant="caption" tone="muted">
            {t('tryOnSettings.showInHint')}
          </Text>
          <SegmentedControl
            value={tryOn.sizePreview}
            onChange={(sizePreview) => set({ sizePreview })}
            options={SIZE_PREVIEWS.map((value) => ({
              value,
              label: t(`tryOnSettings.size_${value}`),
            }))}
          />
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('tryOnSettings.look')}>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('tryOnSettings.background')}</Text>
          <SegmentedControl
            value={tryOn.background}
            onChange={(background) => set({ background })}
            options={BACKGROUNDS.map((value) => ({
              value,
              label: t(`tryOnSettings.bg_${value}`),
            }))}
          />
        </Card>
        <ListGroup>
          <ToggleRow
            title={t('tryOnSettings.showLabels')}
            value={tryOn.showLabels}
            onValueChange={(showLabels) => set({ showLabels })}
          />
          <ToggleRow
            title={t('tryOnSettings.shareWithTwins')}
            subtitle={
              tryOn.shareWithTwins ? undefined : t('tryOnSettings.shareWithTwinsOff')
            }
            value={tryOn.shareWithTwins}
            onValueChange={(shareWithTwins) => set({ shareWithTwins })}
          />
        </ListGroup>
      </SettingsGroup>

      <ConfirmSheet
        visible={confirmDelete}
        destructive
        title={t('tryOnSettings.deleteTitle')}
        body={t('tryOnSettings.deleteBody')}
        confirmLabel={t('common.delete')}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          removeFile(tryOn.photoUri);
          set({ photoUri: null, photoUpdatedAt: null });
          setConfirmDelete(false);
          showToast({ message: t('tryOnSettings.photoDeleted') });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.sm },
  photoCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  photo: {
    width: 96,
    height: 136,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImage: { width: '100%', height: '100%' },
  photoText: { flex: 1, gap: spacing.sm },
  photoButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tips: { gap: spacing.xs },
  tip: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  shapeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  shape: {
    width: '31.5%',
    minHeight: 132,
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
  },
  shapeLabel: { fontSize: 12 },
  shapeHint: { fontSize: 11, lineHeight: 14 },
});
