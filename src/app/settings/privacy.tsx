/**
 * Settings › Privacy — who sees what, and what the phone lets the app use.
 *
 * The permissions block reads the phone's real answers rather than a stored
 * guess, and re-reads them whenever the page comes back into view, since the
 * user changes them in the phone's own settings and returns here.
 *
 * "Nearby stores" is acted on today: switched off, the app never reads the
 * phone's location, whatever the permission says.
 */

import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  ListGroup,
  ListRow,
  Screen,
  SegmentedControl,
  Text,
  ToggleRow,
} from '@/components/ui';
import { Chevron, InsightCard, SettingsGroup } from '@/features/settings/SettingsBlocks';
import { useAllTwins, useTwinsStatus, useTwinsStore } from '@/store/twins-store';
import { usePreferencesStore } from '@/store/preferences-store';
import type { OutfitsAudience, PrivacySettings } from '@/store/settings-types';
import { spacing } from '@/theme/tokens';

type PermissionState = 'allowed' | 'limited' | 'denied' | 'notAsked';

type Permissions = { camera: PermissionState; photos: PermissionState; location: PermissionState };

function toState(response: { granted: boolean; canAskAgain: boolean; status: string }): PermissionState {
  if (response.granted) return 'allowed';
  return response.status === 'undetermined' ? 'notAsked' : 'denied';
}

async function readPermissions(): Promise<Permissions> {
  const [camera, photos, location] = await Promise.all([
    ImagePicker.getCameraPermissionsAsync(),
    ImagePicker.getMediaLibraryPermissionsAsync(),
    Location.getForegroundPermissionsAsync(),
  ]);
  return {
    camera: toState(camera),
    // Access to selected photos only is granted, but limited — worth saying.
    photos: photos.granted && photos.accessPrivileges === 'limited' ? 'limited' : toState(photos),
    location: toState(location),
  };
}

export default function PrivacySettingsScreen() {
  const { t } = useTranslation();
  const privacy = usePreferencesStore((state) => state.privacy);
  const update = usePreferencesStore((state) => state.update);
  const [permissions, setPermissions] = useState<Permissions | null>(null);
  const router = useRouter();

  const twins = useAllTwins();
  const twinsStatus = useTwinsStatus();
  const loadTwins = useTwinsStore((state) => state.load);
  useEffect(() => {
    if (twinsStatus === 'idle') void loadTwins();
  }, [twinsStatus, loadTwins]);
  const blockedCount = twins.filter((twin) => twin.relation === 'blocked').length;

  const set = (patch: Partial<PrivacySettings>) => update('privacy', patch);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      void readPermissions().then((result) => {
        if (live) setPermissions(result);
      });
      return () => {
        live = false;
      };
    }, []),
  );

  const permissionValue = (state: PermissionState | undefined) =>
    state ? t(`privacySettings.perm_${state}`) : t('common.loading');

  return (
    <Screen scroll underHeader>
      <InsightCard icon="lock">{t('privacySettings.intro')}</InsightCard>

      <SettingsGroup label={t('privacySettings.styleTwins')}>
        <ListGroup>
          <ToggleRow
            title={t('privacySettings.searchable')}
            subtitle={privacy.searchable ? t('privacySettings.searchableOn') : t('privacySettings.searchableOff')}
            value={privacy.searchable}
            onValueChange={(searchable) => set({ searchable })}
          />
          <ToggleRow
            title={t('privacySettings.shareMix')}
            subtitle={t('privacySettings.shareMixHint')}
            value={privacy.shareStyleMix}
            onValueChange={(shareStyleMix) => set({ shareStyleMix })}
          />
          <ListRow
            title={t('privacySettings.blocked')}
            value={
              blockedCount > 0
                ? t('privacySettings.blockedCount', { count: blockedCount })
                : t('privacySettings.blockedNone')
            }
            trailing={<Chevron />}
            onPress={() => router.push('/settings/blocked')}
          />
        </ListGroup>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('privacySettings.outfitsAudience')}</Text>
          <SegmentedControl<OutfitsAudience>
            value={privacy.outfitsAudience}
            onChange={(outfitsAudience) => set({ outfitsAudience })}
            options={[
              { value: 'friends', label: t('privacySettings.audienceFriends') },
              { value: 'me', label: t('privacySettings.audienceMe') },
            ]}
          />
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('privacySettings.location')}>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('privacySettings.nearbyStores')}</Text>
          <Text variant="caption" tone="muted">
            {privacy.nearbyStores
              ? t('privacySettings.nearbyStoresOn')
              : t('privacySettings.nearbyStoresOff')}
          </Text>
          <SegmentedControl<'whileUsing' | 'never'>
            value={privacy.nearbyStores ? 'whileUsing' : 'never'}
            onChange={(value) => set({ nearbyStores: value === 'whileUsing' })}
            options={[
              { value: 'whileUsing', label: t('privacySettings.whileUsing') },
              { value: 'never', label: t('privacySettings.never') },
            ]}
          />
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('privacySettings.permissions')} note={t('privacySettings.permissionsNote')}>
        <ListGroup>
          <ListRow
            title={t('privacySettings.camera')}
            subtitle={t('privacySettings.cameraHint')}
            value={permissionValue(permissions?.camera)}
          />
          <ListRow
            title={t('privacySettings.photos')}
            subtitle={t('privacySettings.photosHint')}
            value={permissionValue(permissions?.photos)}
          />
          <ListRow
            title={t('privacySettings.locationPermission')}
            subtitle={t('privacySettings.locationHint')}
            value={permissionValue(permissions?.location)}
          />
        </ListGroup>
        <Button
          variant="secondary"
          fullWidth
          label={t('privacySettings.openPhoneSettings')}
          onPress={() => void Linking.openSettings()}
        />
      </SettingsGroup>

      <SettingsGroup label={t('privacySettings.storesSee')}>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('privacySettings.anonymousTotals')}</Text>
          <Text variant="caption" tone="muted">
            {t('privacySettings.anonymousTotalsBody')}
          </Text>
        </Card>
      </SettingsGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
