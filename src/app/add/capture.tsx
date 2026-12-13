/**
 * Step 1: get photos in.
 *
 * Two ways, on one screen rather than two: the camera for clothes in front of
 * you, the library for photos you already have. Both drop into the same
 * batch, because "take three, then pick two more" is a normal thing to do and
 * making it two separate journeys would be the app's problem, not the user's.
 *
 * Reading happens here, as each photo arrives, not on the review screen. By
 * the time someone has taken their fourth photo the first three are done, so
 * the wait disappears into the work. Each photo is read on its own so one bad
 * one cannot sink the batch.
 */

import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, EmptyState, Icon, Screen, Text } from '@/components/ui';
import { detectGarments, detectorStatus, withCrops } from '@/services/detection';
import { withEmbeddings } from '@/services/embedding';
import { foundFromDetection, useAddStore, useShots, type Shot } from '@/store/add-store';
import { showToast } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export default function CaptureScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const shots = useShots();
  const addShots = useAddStore((state) => state.addShots);
  const removeShot = useAddStore((state) => state.removeShot);
  const setShotStatus = useAddStore((state) => state.setShotStatus);
  const setReading = useAddStore((state) => state.setReading);
  const addFound = useAddStore((state) => state.addFound);
  const found = useAddStore((state) => state.found);

  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const camera = useRef<CameraView>(null);

  const detector = detectorStatus();

  /** Reads one photo and files whatever it found against that photo. */
  const read = useCallback(
    async (shot: Shot) => {
      if (!detectorStatus().available) return;

      setShotStatus(shot.id, 'reading');
      setReading(true);
      try {
        const { garments: found } = await detectGarments(shot.uri);
        // Each piece's crop is described for the stylist while the photo is
        // still to hand: once saved, only the whole shot is kept, not the box.
        const garments = await withEmbeddings(shot.uri, await withCrops(shot.uri, found));
        addFound(garments.map((garment) => foundFromDetection(shot.id, garment)));
        setShotStatus(shot.id, 'read', garments.length);
      } catch (error) {
        // One unreadable photo is not a failed batch. The row says so, and
        // the user can drop it or carry on.
        setShotStatus(shot.id, 'failed');
        showToast({
          message: t('addItem.couldNotRead'),
          detail: error instanceof Error ? error.message : undefined,
        });
      } finally {
        setReading(useAddStore.getState().shots.some((s) => s.status === 'reading'));
      }
    },
    [addFound, setReading, setShotStatus, t],
  );

  const take = useCallback(async () => {
    const photo = await camera.current?.takePictureAsync({ skipProcessing: true });
    if (!photo) return;
    const [shot] = addShots([photo.uri]);
    void read(shot);
  }, [addShots, read]);

  const pick = useCallback(async () => {
    const granted = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!granted.granted) {
      showToast({ message: t('addItem.needsLibrary') });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 1,
    });
    if (result.canceled) return;

    const added = addShots(result.assets.map((asset) => asset.uri));
    // Sequentially: the model holds a good deal of memory while it runs, and
    // five at once on a mid-range phone is how you get killed by the OS.
    for (const shot of added) await read(shot);
  }, [addShots, read, t]);

  const total = found.length;

  if (cameraOpen) {
    return (
      <View style={styles.cameraWrap}>
        <CameraView
          ref={camera}
          facing="back"
          onCameraReady={() => setReady(true)}
          style={styles.camera}
        />

        <View style={[styles.cameraBar, { backgroundColor: colors.bg }]}>
          <Button
            label={t('common.done')}
            variant="secondary"
            compact
            onPress={() => setCameraOpen(false)}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('addItem.takePhoto')}
            disabled={!ready}
            onPress={take}
            style={[styles.shutter, { borderColor: colors.ink, opacity: ready ? 1 : 0.4 }]}
          >
            <View style={[styles.shutterInner, { backgroundColor: colors.accent }]} />
          </Pressable>

          <Text variant="caption" tone="muted" style={styles.shutterCount}>
            {t('addItem.shotCount', { count: shots.length })}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <Screen scroll withTabBar={false} contentStyle={styles.content}>
      {!detector.available ? (
        <Card size="lg" style={{ ...styles.notice, borderColor: colors.line }}>
          <Icon name="info" size={20} color={colors.accentDeep} />
          <View style={styles.flex}>
            <Text variant="bodyStrong" style={styles.noticeTitle}>
              {t('addItem.detectorOffTitle')}
            </Text>
            <Text variant="caption" tone="muted">
              {detector.reason === 'noNativeModule'
                ? t('addItem.detectorOffGo')
                : t('addItem.detectorOffFailed')}
            </Text>
          </View>
        </Card>
      ) : null}

      <Card size="lg" style={styles.block}>
        <Text variant="bodyStrong">{t('addItem.takePhotos')}</Text>
        <Text variant="caption" tone="muted">
          {t('addItem.layFlatTip')}
        </Text>
        <Button
          label={t('addItem.openCamera')}
          fullWidth
          icon={<Icon name="camera" size={18} color={colors.onAccent} />}
          onPress={async () => {
            if (!permission?.granted) {
              const asked = await requestPermission();
              if (!asked.granted) {
                showToast({ message: t('addItem.needsCamera') });
                return;
              }
            }
            setCameraOpen(true);
          }}
        />
      </Card>

      <Card size="lg" style={styles.block}>
        <Text variant="bodyStrong">{t('addItem.orChoose')}</Text>
        <Text variant="caption" tone="muted">
          {t('addItem.selectAsMany')}
        </Text>
        <Button label={t('addItem.choosePhotos')} variant="secondary" fullWidth onPress={pick} />
      </Card>

      {shots.length > 0 ? (
        <>
          <Text variant="bodyStrong">{t('addItem.inThisBatch', { count: shots.length })}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
            {shots.map((shot) => (
              <ShotTile key={shot.id} shot={shot} onRemove={() => removeShot(shot.id)} />
            ))}
          </ScrollView>
        </>
      ) : (
        <EmptyState title={t('addItem.noPhotosYet')} body={t('addItem.noPhotosBody')} />
      )}

      <Text variant="caption" tone="muted" center>
        {t('addItem.onThisPhone')}
      </Text>

      <Button
        label={
          detector.available
            ? t('addItem.checkAndSaveN', { count: total })
            : t('addItem.continueWithPhotos')
        }
        fullWidth
        missingReason={shots.length === 0 ? t('addItem.addOnePhoto') : undefined}
        onPress={() => router.push('/add/review')}
      />
    </Screen>
  );
}

function ShotTile({ shot, onRemove }: { shot: Shot; onRemove: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const caption =
    shot.status === 'reading'
      ? t('addItem.reading')
      : shot.status === 'failed'
        ? t('addItem.unreadable')
        : shot.status === 'read'
          ? t('addItem.foundN', { count: shot.found })
          : t('addItem.queued');

  return (
    <View style={styles.tile}>
      <Image
        source={{ uri: shot.uri }}
        accessibilityIgnoresInvertColors
        style={[styles.thumb, { borderRadius: radius.sm, backgroundColor: colors.surfaceSunken }]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('addItem.removePhoto')}
        onPress={onRemove}
        style={[styles.remove, { backgroundColor: colors.ink, borderRadius: radius.pill }]}
      >
        <Icon name="close" size={12} color={colors.bg} />
      </Pressable>

      <Text
        variant="caption"
        tone={shot.status === 'failed' ? 'danger' : 'muted'}
        numberOfLines={1}
        style={styles.tileCaption}
      >
        {caption}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },

  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm2, borderWidth: 1 },
  noticeTitle: { fontSize: 14 },

  block: { gap: spacing.sm },

  strip: { gap: spacing.sm, paddingVertical: spacing.xxs },
  tile: { width: 96, gap: spacing.xxs },
  thumb: { width: 96, height: 96 },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileCaption: { fontSize: 11 },

  cameraWrap: { flex: 1 },
  camera: { flex: 1 },
  cameraBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  shutter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 52, height: 52, borderRadius: 26 },
  shutterCount: { minWidth: MIN_TOUCH_TARGET, textAlign: 'right' },
});
