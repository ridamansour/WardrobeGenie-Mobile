/**
 * Style twins — the people who dress like the user, laid out as the
 * prototype lays them out: a way to share your own style, whether you can be
 * found, a search, then requests, friends, the matching-look card and people
 * you might like.
 *
 * Two honest departures. The prototype shares a web link; this app has no
 * website for that link to open, so the card shares the user's @handle
 * through the phone's share sheet instead. And search looks through people
 * the app already knows about — finding strangers needs the service.
 *
 * Every answer here is undoable from the toast.
 */

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Icon,
  Label,
  ListGroup,
  Screen,
  ScoreRing,
  Text,
  ToggleRow,
} from '@/components/ui';
import type { StyleTwin, TwinRelation } from '@/db/types';
import { useHandle } from '@/features/profile/useHandle';
import { TwinAvatar } from '@/features/twins/TwinAvatar';
import { usePreferencesStore } from '@/store/preferences-store';
import { useToastStore } from '@/store/toast-store';
import { useAllTwins, useTwinsStatus, useTwinsStore } from '@/store/twins-store';
import { useTheme } from '@/theme';
import { ACCENTS } from '@/theme/palettes';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export default function StyleTwinsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const handle = useHandle();

  const twins = useAllTwins();
  const status = useTwinsStatus();
  const load = useTwinsStore((state) => state.load);
  const setRelation = useTwinsStore((state) => state.setRelation);
  const showToast = useToastStore((state) => state.show);

  const accent = usePreferencesStore((state) => state.accent);
  const searchable = usePreferencesStore((state) => state.privacy.searchable);
  const updatePreferences = usePreferencesStore((state) => state.update);

  const [query, setQuery] = useState('');

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  const visible = twins.filter((twin) => twin.relation !== 'blocked');
  const requests = visible.filter((twin) => twin.relation === 'request');
  const friends = visible.filter((twin) => twin.relation === 'friend');
  const suggested = visible.filter(
    (twin) => twin.relation === 'suggested' || twin.relation === 'requested',
  );

  const needle = query.trim().toLowerCase().replace(/^@/, '');
  const results = needle
    ? visible.filter((twin) =>
        `${twin.name} ${twin.handle ?? ''}`.toLowerCase().includes(needle),
      )
    : [];

  const open = (twin: StyleTwin) => router.push(`/twins/${twin.id}`);

  const answer = async (twin: StyleTwin, relation: TwinRelation, message: string) => {
    const previous = await setRelation(twin.id, relation);
    showToast({
      message,
      ...(previous
        ? { actionLabel: t('common.undo'), onAction: () => void setRelation(twin.id, previous) }
        : {}),
    });
  };

  const toggleRequest = (twin: StyleTwin) => {
    const sent = twin.relation === 'requested';
    void setRelation(twin.id, sent ? 'suggested' : 'requested').then(() =>
      showToast({
        message: sent
          ? t('twins.requestCancelled', { name: twin.name })
          : t('twins.requestSent', { name: twin.name }),
      }),
    );
  };

  const shareHandle = () => void Share.share({ message: t('twins.shareMessage', { handle }) });

  const fill = ACCENTS[accent].light.accent;

  return (
    <Screen scroll underHeader contentStyle={styles.content}>
      <Text variant="caption" tone="muted" style={styles.subtitle}>
        {t('twins.subtitle')}
      </Text>

      <View style={[styles.shareCard, { backgroundColor: fill }]}>
        <Text variant="bodyStrong" style={styles.onFill}>
          {t('twins.shareTitle')}
        </Text>
        <Text variant="caption" style={styles.onFillMuted}>
          {t('twins.shareBody')}
        </Text>
        <View style={styles.shareRow}>
          <View style={styles.handleBox}>
            <Text variant="body" style={styles.onFill} numberOfLines={1}>
              {handle}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={shareHandle}
            style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}
          >
            <Text variant="small" style={{ color: fill }}>
              {t('twins.share')}
            </Text>
          </Pressable>
        </View>
      </View>

      <ListGroup>
        <ToggleRow
          title={t('privacySettings.searchable')}
          subtitle={
            searchable ? t('twins.searchableOn', { handle }) : t('privacySettings.searchableOff')
          }
          value={searchable}
          onValueChange={(on) => updatePreferences('privacy', { searchable: on })}
        />
      </ListGroup>

      <View style={styles.searchBlock}>
        <View
          style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.line }]}
        >
          <Icon name="search" size={18} color={colors.inkMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('twins.searchPlaceholder')}
            placeholderTextColor={colors.inkMuted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={t('twins.searchPlaceholder')}
            style={[styles.searchInput, { color: colors.ink }]}
          />
        </View>
        <Text variant="caption" tone="muted">
          {t('twins.searchHint')}
        </Text>
      </View>

      {needle ? (
        <View style={styles.section}>
          <Label>{t('twins.found', { count: results.length })}</Label>
          {results.length > 0 ? (
            <ListGroup>
              {results.map((twin) => (
                <PersonRow
                  key={twin.id}
                  twin={twin}
                  detail={[
                    twin.handle,
                    t('twins.likeYou', { percent: twin.matchPercent }),
                    twin.relation === 'friend' ? t('twins.friend') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onPress={() => open(twin)}
                  trailing={
                    twin.relation === 'friend' ? (
                      <SmallPill label={t('twins.open')} onPress={() => open(twin)} />
                    ) : twin.relation === 'request' ? (
                      <SmallPill
                        label={t('twins.accept')}
                        filled
                        onPress={() =>
                          void answer(twin, 'friend', t('twins.acceptedToast', { name: twin.name }))
                        }
                      />
                    ) : (
                      <SmallPill
                        label={
                          twin.relation === 'requested' ? t('twins.requested') : t('twins.addFriend')
                        }
                        filled={twin.relation === 'requested'}
                        onPress={() => toggleRequest(twin)}
                      />
                    )
                  }
                />
              ))}
            </ListGroup>
          ) : (
            <View style={[styles.noMatch, { borderColor: colors.line }]}>
              <Text variant="body" tone="muted" center>
                {t('twins.noMatch', { query: query.trim() })}
              </Text>
              <Button
                variant="secondary"
                compact
                label={t('twins.shareInstead')}
                onPress={shareHandle}
              />
            </View>
          )}
          <Text variant="caption" tone="muted">
            {t('twins.addFriendNote')}
          </Text>
        </View>
      ) : (
        <>
          {requests.length > 0 ? (
            <View style={styles.section}>
              <Label>{t('twins.requests', { count: requests.length })}</Label>
              <ListGroup>
                {requests.map((twin) => (
                  <View key={twin.id}>
                    <PersonRow
                      twin={twin}
                      detail={[twin.handle, t('twins.likeYou', { percent: twin.matchPercent })]
                        .filter(Boolean)
                        .join(' · ')}
                      onPress={() => open(twin)}
                    />
                    <View style={styles.requestButtons}>
                      <Button
                        label={t('twins.accept')}
                        onPress={() =>
                          void answer(twin, 'friend', t('twins.acceptedToast', { name: twin.name }))
                        }
                        style={styles.flex}
                      />
                      <Button
                        variant="secondary"
                        label={t('twins.notNow')}
                        onPress={() =>
                          void answer(
                            twin,
                            'declined',
                            t('twins.declinedToast', { name: twin.name }),
                          )
                        }
                        style={styles.flex}
                      />
                    </View>
                  </View>
                ))}
              </ListGroup>
            </View>
          ) : null}

          {friends.length > 0 ? (
            <View style={styles.section}>
              <Label>{t('twins.friends', { count: friends.length })}</Label>
              <ListGroup>
                {friends.map((twin) => (
                  <PersonRow
                    key={twin.id}
                    twin={twin}
                    detail={
                      twin.traits.length > 0
                        ? twin.traits.join(' · ')
                        : t('twins.likeYou', { percent: twin.matchPercent })
                    }
                    onPress={() => open(twin)}
                    trailing={
                      <ScoreRing
                        percent={twin.matchPercent}
                        size={48}
                        label={t('twins.matchLabel', { percent: twin.matchPercent })}
                      />
                    }
                  />
                ))}
              </ListGroup>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/plan')}
            style={({ pressed }) => [
              styles.planCard,
              { backgroundColor: colors.surface, borderColor: colors.line },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.planIcon, { backgroundColor: colors.sponsored }]}>
              <Icon name="people" size={22} color={colors.onSponsored} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('twins.planMatchingLook')}</Text>
              <Text variant="caption" tone="muted">
                {t('twins.planMatchingLookHint')}
              </Text>
            </View>
            <Icon name="chevronEnd" size={18} color={colors.inkMuted} />
          </Pressable>

          {suggested.length > 0 ? (
            <View style={styles.section}>
              <Label>{t('twins.suggested')}</Label>
              <Text variant="caption" tone="muted">
                {t('twins.suggestedHint')}
              </Text>
              <ListGroup>
                {suggested.map((twin) => (
                  <PersonRow
                    key={twin.id}
                    twin={twin}
                    title={`${twin.handle ?? twin.name} · ${twin.matchPercent}%`}
                    detail={twin.traits[0] ?? t('twins.likeYou', { percent: twin.matchPercent })}
                    onPress={() => open(twin)}
                    trailing={
                      <SmallPill
                        label={
                          twin.relation === 'requested' ? t('twins.requested') : t('twins.addFriend')
                        }
                        filled={twin.relation === 'requested'}
                        onPress={() => toggleRequest(twin)}
                      />
                    }
                  />
                ))}
              </ListGroup>
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

/** One person: their colour, name, a line about them, and an action. */
function PersonRow({
  twin,
  title,
  detail,
  onPress,
  trailing,
}: {
  twin: StyleTwin;
  title?: string;
  detail: string;
  onPress: () => void;
  trailing?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.person}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title ?? twin.name}, ${detail}`}
        accessibilityHint={t('twins.openProfileHint')}
        onPress={onPress}
        style={({ pressed }) => [styles.personMain, pressed && styles.pressed]}
      >
        <TwinAvatar name={twin.name} />
        <View style={styles.flex}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {title ?? twin.name}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {detail}
          </Text>
        </View>
      </Pressable>
      {trailing}
    </View>
  );
}

/** The prototype's small round outlined button; filled once it is "on". */
function SmallPill({
  label,
  filled = false,
  onPress,
}: {
  label: string;
  filled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: filled }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: colors.accent,
          backgroundColor: filled ? colors.accent : colors.surface,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text variant="small" style={{ color: filled ? colors.onAccent : colors.accentDeep }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  subtitle: { marginTop: -spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  section: { gap: spacing.sm },

  shareCard: { gap: spacing.md, padding: spacing.md2, borderRadius: radius.lg },
  onFill: { color: '#ffffff' },
  onFillMuted: { color: '#dff0ee' },
  shareRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  handleBox: {
    flex: 1,
    minWidth: 0,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.xs,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  shareButton: {
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xs,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
  },

  searchBlock: { gap: spacing.xs },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, paddingVertical: 0 },
  noMatch: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: spacing.sm,
    alignItems: 'center',
  },

  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 68,
    paddingHorizontal: spacing.md2,
    paddingVertical: spacing.sm,
  },
  personMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  requestButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md2,
    paddingBottom: spacing.md,
  },
  pill: {
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md2,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'center',
    flexShrink: 0,
  },

  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  planIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
