/**
 * One style twin's profile: how closely they match, and why.
 *
 * The score is broken into its parts only when the parts were supplied. A twin
 * with just an overall figure shows the ring and no bars, rather than three
 * bars at zero that would read as "nothing in common".
 *
 * The prototype's shared boards and "how they wear pieces like yours" need the
 * twin's own wardrobe, which only the service has, so they are not drawn.
 */

import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import {
  Avatar,
  Button,
  Card,
  Chip,
  EmptyState,
  Label,
  Screen,
  ScoreRing,
  Text,
} from '@/components/ui';
import type { StyleTwin, TwinRelation } from '@/db/types';
import { MatchBar } from '@/features/twins/MatchBar';
import { useToastStore } from '@/store/toast-store';
import { useTwinById, useTwinsStatus, useTwinsStore } from '@/store/twins-store';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export default function TwinProfileScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  const twin = useTwinById(id);
  const status = useTwinsStatus();
  const load = useTwinsStore((state) => state.load);
  const setRelation = useTwinsStore((state) => state.setRelation);
  const showToast = useToastStore((state) => state.show);

  // Opened straight from the Genie card, the list may not be loaded yet.
  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  if (!twin) {
    return (
      <Screen underHeader>
        {status === 'ready' || status === 'error' ? (
          <EmptyState title={t('twins.notFoundTitle')} body={t('twins.notFoundBody')} />
        ) : null}
      </Screen>
    );
  }

  const firstName = twin.name.split(' ')[0] ?? twin.name;

  const change = async (relation: TwinRelation, message: string) => {
    const previous = await setRelation(twin.id, relation);
    showToast({
      message,
      ...(previous
        ? { actionLabel: t('common.undo'), onAction: () => void setRelation(twin.id, previous) }
        : {}),
    });
  };

  const bars = [
    { label: t('twins.partStyle'), value: twin.stylePercent },
    { label: t('twins.partColour'), value: twin.colourPercent },
    { label: t('twins.partFit'), value: twin.fitPercent },
  ].filter((bar): bar is { label: string; value: number } => bar.value !== null);

  return (
    <Screen scroll underHeader contentStyle={styles.content}>
      <Stack.Screen options={{ title: t('twins.profileTitle', { name: firstName }) }} />

      <View style={styles.head}>
        <Avatar
          name={twin.name}
          size={64}
          background={colors.accentSoft}
          color={colors.onAccentSoft}
        />
        <View style={styles.headText}>
          <Text variant="heading" accessibilityRole="header">
            {twin.name}
          </Text>
          <Text variant="caption" tone="muted">
            {relationLine(twin, t)}
          </Text>
        </View>
        <ScoreRing
          percent={twin.matchPercent}
          size={64}
          caption={t('twins.match')}
          label={t('twins.matchLabel', { percent: twin.matchPercent })}
        />
      </View>

      {bars.length > 0 || twin.traits.length > 0 ? (
        <Card style={styles.card}>
          <Label>{t('twins.whyYouMatch')}</Label>
          {bars.map((bar) => (
            <MatchBar key={bar.label} label={bar.label} percent={bar.value} />
          ))}
          {twin.traits.length > 0 ? (
            <View style={styles.chips}>
              {twin.traits.map((trait) => (
                <Chip key={trait} label={trait} />
              ))}
            </View>
          ) : null}
          {twin.difference ? (
            <Text variant="caption" tone="muted">
              {t('twins.difference', { text: twin.difference })}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <RelationActions twin={twin} onChange={change} />

      {twin.relation !== 'blocked' ? (
        <Button
          variant="text"
          label={t('twins.block', { name: firstName })}
          accessibilityHint={t('twins.blockHint')}
          onPress={() => void change('blocked', t('twins.blockedToast', { name: twin.name }))}
          style={styles.block}
        />
      ) : null}

      <Text variant="caption" tone="muted">
        {t('twins.theyChose', { name: firstName })}
      </Text>
    </Screen>
  );
}

/** What the user can do next, which depends entirely on where they stand. */
function RelationActions({
  twin,
  onChange,
}: {
  twin: StyleTwin;
  onChange: (relation: TwinRelation, message: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const showToast = useToastStore((state) => state.show);

  switch (twin.relation) {
    case 'friend':
      return (
        <Button
          fullWidth
          label={t('twins.planMatchingLook')}
          onPress={() =>
            showToast({
              message: t('common.comingSoon'),
              detail: t('common.serviceNotConnected'),
            })
          }
        />
      );
    case 'request':
      return (
        <View style={styles.actions}>
          <Button
            fullWidth
            label={t('twins.accept')}
            onPress={() => void onChange('friend', t('twins.acceptedToast', { name: twin.name }))}
          />
          <Button
            fullWidth
            variant="secondary"
            label={t('twins.notNow')}
            onPress={() =>
              void onChange('declined', t('twins.declinedToast', { name: twin.name }))
            }
          />
        </View>
      );
    case 'requested':
      return (
        <Button
          fullWidth
          variant="secondary"
          label={t('twins.cancelRequest')}
          onPress={() =>
            void onChange('suggested', t('twins.requestCancelled', { name: twin.name }))
          }
        />
      );
    case 'suggested':
    case 'declined':
      return (
        <Button
          fullWidth
          label={t('twins.addFriend')}
          onPress={() => void onChange('requested', t('twins.requestSent', { name: twin.name }))}
        />
      );
    case 'blocked':
      return (
        <Button
          fullWidth
          variant="secondary"
          label={t('twins.unblock')}
          onPress={() => void onChange('suggested', t('twins.unblocked', { name: twin.name }))}
        />
      );
  }
}

function relationLine(twin: StyleTwin, t: TFunction): string {
  switch (twin.relation) {
    case 'friend':
      return twin.sharedOutfits > 0
        ? t('twins.friendSharing', { count: twin.sharedOutfits })
        : t('twins.friend');
    case 'request':
      return t('twins.wantsToConnect');
    case 'requested':
      return t('twins.requestPending');
    case 'suggested':
    case 'declined':
      return [twin.handle, t('twins.suggestedForYou')].filter(Boolean).join(' · ');
    case 'blocked':
      return t('twins.blockedLine');
  }
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.sm },
  headText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  card: { gap: spacing.sm2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  actions: { gap: spacing.sm },
  block: { alignSelf: 'center' },
});
