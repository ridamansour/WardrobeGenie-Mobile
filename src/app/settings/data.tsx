/**
 * Settings › History & data — what is kept, getting a copy, and deleting it.
 *
 * Every action here is real. Retention prunes outfit history now and at each
 * launch; clearing history empties it; export hands every table to the phone's
 * share sheet; deleting removes the wardrobe, its photos, every setting, the
 * wishlist and the account.
 *
 * The destructive ones ask first, and the cancel button names what stays.
 * Deleting everything asks for the word DELETE as well — one tap on a sheet is
 * too little for something with no undo.
 */

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Card,
  ListGroup,
  ListRow,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  ToggleRow,
} from '@/components/ui';
import { countOutfitHistory } from '@/db/repositories/outfits';
import {
  applyRetention,
  clearHistory,
  deleteEverything,
  shareExport,
} from '@/features/settings/data-actions';
import { Chevron, ConfirmSheet, SettingsGroup } from '@/features/settings/SettingsBlocks';
import { usePreferencesStore } from '@/store/preferences-store';
import { RETENTIONS, type Retention } from '@/store/settings-types';
import { useToastStore } from '@/store/toast-store';
import { spacing } from '@/theme/tokens';

type Sheet = 'clear' | 'delete' | null;

export default function DataSettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const data = usePreferencesStore((state) => state.data);
  const update = usePreferencesStore((state) => state.update);
  const showToast = useToastStore((state) => state.show);

  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshCount = useCallback(() => {
    void countOutfitHistory().then(setHistoryCount);
  }, []);
  useFocusEffect(refreshCount);

  const changeRetention = async (historyRetention: Retention) => {
    update('data', { historyRetention });
    const removed = await applyRetention(historyRetention);
    refreshCount();
    if (removed > 0) showToast({ message: t('dataSettings.pruned', { count: removed }) });
  };

  const confirmWord = t('dataSettings.confirmWord');
  const canDelete = typed.trim().toUpperCase() === confirmWord.toUpperCase();

  return (
    <Screen scroll underHeader>
      <SettingsGroup label={t('dataSettings.recommendations')}>
        <ListGroup>
          <ToggleRow
            title={t('dataSettings.improve')}
            subtitle={
              data.improveRecommendations
                ? t('dataSettings.improveOn')
                : t('dataSettings.improveOff')
            }
            value={data.improveRecommendations}
            onValueChange={(improveRecommendations) => update('data', { improveRecommendations })}
          />
        </ListGroup>
      </SettingsGroup>

      <SettingsGroup label={t('dataSettings.outfitHistory')}>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('dataSettings.keepHistory')}</Text>
          <Text variant="caption" tone="muted">
            {t('dataSettings.keepHistoryHint')}
          </Text>
          <SegmentedControl
            value={data.historyRetention}
            onChange={(value) => void changeRetention(value)}
            options={RETENTIONS.map((value) => ({
              value,
              label: t(`dataSettings.retention_${value}`),
            }))}
          />
        </Card>
        <ListGroup>
          <ListRow
            title={t('dataSettings.clearHistory')}
            value={
              historyCount === null
                ? undefined
                : t('dataSettings.historyCount', { count: historyCount })
            }
            disabled={historyCount === 0}
            onPress={historyCount === 0 ? undefined : () => setSheet('clear')}
          />
        </ListGroup>
      </SettingsGroup>

      <SettingsGroup label={t('dataSettings.yourData')}>
        <ListGroup>
          <ListRow
            title={t('dataSettings.export')}
            subtitle={t('dataSettings.exportHint')}
            trailing={<Chevron />}
            onPress={async () => {
              try {
                await shareExport(t('dataSettings.exportTitle'));
              } catch {
                showToast({ message: t('dataSettings.exportFailed'), tone: 'error' });
              }
            }}
          />
        </ListGroup>
      </SettingsGroup>

      <SettingsGroup label={t('dataSettings.deleteGroup')}>
        <ListGroup>
          <ListRow
            title={t('dataSettings.deleteAll')}
            subtitle={t('dataSettings.deleteAllHint')}
            destructive
            onPress={() => {
              setTyped('');
              setSheet('delete');
            }}
          />
        </ListGroup>
      </SettingsGroup>

      <ConfirmSheet
        visible={sheet === 'clear'}
        destructive
        title={t('dataSettings.clearTitle')}
        body={t('dataSettings.clearBody', { count: historyCount ?? 0 })}
        confirmLabel={t('dataSettings.clear')}
        onClose={() => setSheet(null)}
        onConfirm={async () => {
          setSheet(null);
          const removed = await clearHistory();
          refreshCount();
          showToast({ message: t('dataSettings.cleared', { count: removed }) });
        }}
      />

      <ConfirmSheet
        visible={sheet === 'delete'}
        destructive
        busy={busy}
        title={t('dataSettings.deleteTitle')}
        body={t('dataSettings.deleteBody')}
        confirmLabel={t('dataSettings.deleteForever')}
        missingReason={canDelete ? undefined : t('dataSettings.typeFirst', { word: confirmWord })}
        onClose={() => setSheet(null)}
        onConfirm={async () => {
          setBusy(true);
          const outcome = await deleteEverything();
          setBusy(false);
          setSheet(null);
          showToast({
            message: t(`dataSettings.deleted_${outcome}`),
            tone: outcome === 'done' ? 'neutral' : 'error',
            ...(outcome === 'accountNeedsSignIn'
              ? {
                  actionLabel: t('account.signIn'),
                  onAction: () => router.push('/settings/account'),
                }
              : {}),
          });
          router.dismissTo('/');
        }}
      >
        <TextField
          label={t('dataSettings.typeToConfirm', { word: confirmWord })}
          hint={t('dataSettings.typeHint')}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
        />
      </ConfirmSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
