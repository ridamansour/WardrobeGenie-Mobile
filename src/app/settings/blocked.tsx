/**
 * Settings › Privacy › Blocked people.
 *
 * Everyone the user has blocked from their style twins, with a way back. A
 * blocked person is hidden from every twin list and cannot see the user's
 * style; unblocking returns them to suggestions, not to friends — a friendship
 * has to be asked for again.
 */

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { Avatar, Button, EmptyState, ListGroup, ListRow, Screen } from '@/components/ui';
import { useToastStore } from '@/store/toast-store';
import { useAllTwins, useTwinsStatus, useTwinsStore } from '@/store/twins-store';
import { useTheme } from '@/theme';

export default function BlockedPeopleScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const twins = useAllTwins();
  const status = useTwinsStatus();
  const load = useTwinsStore((state) => state.load);
  const setRelation = useTwinsStore((state) => state.setRelation);
  const showToast = useToastStore((state) => state.show);

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  const blocked = twins.filter((twin) => twin.relation === 'blocked');

  if (status === 'ready' && blocked.length === 0) {
    return (
      <Screen underHeader>
        <EmptyState title={t('blocked.emptyTitle')} body={t('blocked.emptyBody')} />
      </Screen>
    );
  }

  return (
    <Screen scroll underHeader>
      <ListGroup>
        {blocked.map((twin) => (
          <ListRow
            key={twin.id}
            title={twin.name}
            subtitle={twin.handle ?? undefined}
            leading={
              <Avatar
                name={twin.name}
                size={40}
                background={colors.surfaceSunken}
                color={colors.inkMuted}
              />
            }
            trailing={
              <Button
                compact
                variant="secondary"
                label={t('twins.unblock')}
                onPress={() =>
                  void setRelation(twin.id, 'suggested').then(() =>
                    showToast({
                      message: t('twins.unblocked', { name: twin.name }),
                      actionLabel: t('common.undo'),
                      onAction: () => void setRelation(twin.id, 'blocked'),
                    }),
                  )
                }
              />
            }
          />
        ))}
      </ListGroup>
    </Screen>
  );
}
