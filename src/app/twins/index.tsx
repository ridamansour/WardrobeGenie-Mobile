/**
 * Style twins — the people who dress like the user, grouped by where the user
 * stands with each of them.
 *
 * The order is the order of what needs doing: someone waiting for an answer
 * first, then friends, then people the user might like. Every answer here is
 * undoable from the toast, because "Not now" tapped by mistake should not cost
 * the user a friend.
 *
 * What the prototype also shows — searching by @handle and sharing a link —
 * needs the service, which is not connected, so it is left out rather than
 * drawn as controls that do nothing.
 */

import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  EmptyState,
  Icon,
  Label,
  ListGroup,
  Screen,
  Text,
} from '@/components/ui';
import type { StyleTwin, TwinRelation } from '@/db/types';
import { TwinRow } from '@/features/twins/TwinRow';
import { useToastStore } from '@/store/toast-store';
import { useAllTwins, useTwinsStatus, useTwinsStore } from '@/store/twins-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export default function StyleTwinsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const twins = useAllTwins();
  const status = useTwinsStatus();
  const load = useTwinsStore((state) => state.load);
  const setRelation = useTwinsStore((state) => state.setRelation);
  const showToast = useToastStore((state) => state.show);

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  const requests = twins.filter((twin) => twin.relation === 'request');
  const friends = twins.filter((twin) => twin.relation === 'friend');
  const suggested = twins.filter(
    (twin) => twin.relation === 'suggested' || twin.relation === 'requested',
  );

  const open = (twin: StyleTwin) => router.push(`/twins/${twin.id}`);

  /** Changes a relation and offers to put it back. */
  const answer = async (twin: StyleTwin, relation: TwinRelation, message: string) => {
    const previous = await setRelation(twin.id, relation);
    showToast({
      message,
      ...(previous
        ? { actionLabel: t('common.undo'), onAction: () => void setRelation(twin.id, previous) }
        : {}),
    });
  };

  const notConnected = () =>
    showToast({ message: t('common.comingSoon'), detail: t('common.serviceNotConnected') });

  if (status === 'ready' && twins.length === 0) {
    return (
      <Screen underHeader>
        <EmptyState title={t('twins.emptyTitle')} body={t('twins.emptyBody')} />
      </Screen>
    );
  }

  return (
    <Screen scroll underHeader contentStyle={styles.content}>
      <Text variant="caption" tone="muted">
        {t('twins.subtitle')}
      </Text>

      {requests.length > 0 ? (
        <View style={styles.section}>
          <Label>{t('twins.requests', { count: requests.length })}</Label>
          <ListGroup>
            {requests.map((twin) => (
              <TwinRow
                key={twin.id}
                twin={twin}
                onPress={() => open(twin)}
                actionBelow
                action={
                  <>
                    <Button
                      compact
                      label={t('twins.accept')}
                      onPress={() =>
                        void answer(twin, 'friend', t('twins.acceptedToast', { name: twin.name }))
                      }
                    />
                    <Button
                      compact
                      variant="text"
                      label={t('twins.notNow')}
                      onPress={() =>
                        void answer(twin, 'declined', t('twins.declinedToast', { name: twin.name }))
                      }
                    />
                  </>
                }
              />
            ))}
          </ListGroup>
        </View>
      ) : null}

      {friends.length > 0 ? (
        <View style={styles.section}>
          <Label>{t('twins.friends', { count: friends.length })}</Label>
          <ListGroup>
            {friends.map((twin) => (
              <TwinRow
                key={twin.id}
                twin={twin}
                detail={
                  twin.traits.length > 0
                    ? twin.traits.join(' · ')
                    : t('twins.likeYou', { percent: twin.matchPercent })
                }
                onPress={() => open(twin)}
                action={
                  <Text variant="bodyStrong" tone="accent">
                    {`${twin.matchPercent}%`}
                  </Text>
                }
              />
            ))}
          </ListGroup>

          <Pressable
            accessibilityRole="button"
            onPress={notConnected}
            style={({ pressed }) => [
              styles.planCard,
              { backgroundColor: colors.sponsored, borderRadius: radius.md },
              pressed && styles.pressed,
            ]}
          >
            <Icon name="people" size={22} color={colors.onSponsored} />
            <View style={styles.flex}>
              <Text variant="bodyStrong" tone="onSponsored">
                {t('twins.planMatchingLook')}
              </Text>
              <Text variant="caption" tone="onSponsored">
                {t('twins.planMatchingLookHint')}
              </Text>
            </View>
            <Icon name="chevronEnd" size={18} color={colors.onSponsored} />
          </Pressable>
        </View>
      ) : null}

      {suggested.length > 0 ? (
        <View style={styles.section}>
          <Label>{t('twins.suggested')}</Label>
          <Text variant="caption" tone="muted">
            {t('twins.suggestedHint')}
          </Text>
          <ListGroup>
            {suggested.map((twin) => {
              const sent = twin.relation === 'requested';
              return (
                <TwinRow
                  key={twin.id}
                  twin={twin}
                  detail={[
                    `${twin.handle ?? twin.name} · ${twin.matchPercent}%`,
                    twin.traits[0],
                  ]
                    .filter(Boolean)
                    .join('\n')}
                  onPress={() => open(twin)}
                  action={
                    <Button
                      compact
                      variant={sent ? 'secondary' : 'primary'}
                      label={sent ? t('twins.requested') : t('twins.addFriend')}
                      accessibilityHint={sent ? t('twins.cancelRequestHint') : undefined}
                      onPress={() =>
                        void setRelation(twin.id, sent ? 'suggested' : 'requested').then(() =>
                          showToast({
                            message: sent
                              ? t('twins.requestCancelled', { name: twin.name })
                              : t('twins.requestSent', { name: twin.name }),
                          }),
                        )
                      }
                    />
                  }
                />
              );
            })}
          </ListGroup>
        </View>
      ) : null}

      <Text variant="caption" tone="muted" style={styles.footnote}>
        {t('twins.privacyNote')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  section: { gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    minHeight: 64,
  },
  pressed: { opacity: 0.8 },
  footnote: { paddingBottom: spacing.lg },
});
