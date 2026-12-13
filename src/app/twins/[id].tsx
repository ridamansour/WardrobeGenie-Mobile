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

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import {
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
import { BoardThumb, LookPieces } from '@/features/twins/SharedPieces';
import { TwinAvatar } from '@/features/twins/TwinAvatar';
import { useBoards, useOutfitsStatus, useOutfitsStore } from '@/store/outfits-store';
import { useWholeWardrobe } from '@/store/wardrobe-store';
import { useToastStore } from '@/store/toast-store';
import { useTwinById, useTwinsStatus, useTwinsStore } from '@/store/twins-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** Height of the pinned action bar for friends, above the safe area. */
const BAR_HEIGHT = 76;

export default function TwinProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const twin = useTwinById(id);
  const status = useTwinsStatus();
  const load = useTwinsStore((state) => state.load);
  const setRelation = useTwinsStore((state) => state.setRelation);
  const showToast = useToastStore((state) => state.show);

  const boards = useBoards();
  const outfitsStatus = useOutfitsStatus();
  const loadOutfits = useOutfitsStore((state) => state.load);
  const keepTwinBoard = useOutfitsStore((state) => state.keepTwinBoard);
  const dropTwinBoard = useOutfitsStore((state) => state.dropTwinBoard);
  const wardrobe = useWholeWardrobe();

  // Opened straight from the Genie card, the lists may not be loaded yet.
  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);
  useEffect(() => {
    if (outfitsStatus === 'idle') void loadOutfits();
  }, [outfitsStatus, loadOutfits]);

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
  const isFriend = twin.relation === 'friend';

  const change = async (relation: TwinRelation, message: string) => {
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

  const bars = [
    { label: t('twins.partStyle'), value: twin.stylePercent },
    { label: t('twins.partColour'), value: twin.colourPercent },
    { label: t('twins.partFit'), value: twin.fitPercent },
  ].filter((bar): bar is { label: string; value: number } => bar.value !== null);

  const savedIds = new Set(
    boards
      .filter((board) => board.fromTwinId === twin.id && board.fromSnapshot)
      .map((board) => board.fromSnapshot?.id),
  );

  /** The user's own piece a look is like, found by name, to open it. */
  const ownPiece = (name: string) =>
    wardrobe.find((garment) => garment.name.toLowerCase() === name.toLowerCase()) ??
    wardrobe.find((garment) => garment.name.toLowerCase().includes(name.toLowerCase()));

  return (
    <View style={styles.fill}>
      <Screen
        scroll
        underHeader
        footerHeight={isFriend ? BAR_HEIGHT : 0}
        contentStyle={styles.content}
      >
        <Stack.Screen options={{ title: t('twins.profileTitle', { name: firstName }) }} />

        <View style={styles.head}>
          <TwinAvatar name={twin.name} size={64} />
          <View style={styles.headText}>
            <Text variant="title" accessibilityRole="header">
              {twin.name}
            </Text>
            <Text variant="caption" tone="muted">
              {relationLine(twin, t)}
            </Text>
          </View>
          <ScoreRing
            percent={twin.matchPercent}
            size={64}
            label={t('twins.matchLabel', { percent: twin.matchPercent })}
          />
        </View>

        {bars.length > 0 || twin.traits.length > 0 ? (
          <Card style={styles.card}>
            <Text variant="bodyStrong">{t('twins.whyYouMatch')}</Text>
            {bars.map((bar) => (
              <MatchBar key={bar.label} label={bar.label} percent={bar.value} />
            ))}
            <View style={styles.chips}>
              {twin.traits.map((trait) => (
                <Chip key={trait} label={trait} />
              ))}
              {twin.difference ? (
                <View style={[styles.diffChip, { borderColor: colors.line }]}>
                  <Text variant="small" tone="muted">
                    {twin.difference}
                  </Text>
                </View>
              ) : null}
            </View>
          </Card>
        ) : null}

        {isFriend && twin.boards.length > 0 ? (
          <View style={styles.section}>
            <Label>{t('twins.boardsShared', { name: firstName })}</Label>
            {twin.boards.map((board) => {
              const saved = savedIds.has(board.id);
              return (
                <Card key={board.id} style={styles.card}>
                  <View style={styles.boardRow}>
                    <BoardThumb pieces={board.thumbs} />
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{board.name}</Text>
                      <Text variant="caption" tone="muted">
                        {`${t('outfits.outfitCount', { count: board.outfitCount })} · ${t(
                          board.access === 'add' ? 'twins.canAdd' : 'twins.canView',
                        )}`}
                      </Text>
                    </View>
                    <Button
                      compact
                      variant={saved ? 'primary' : 'secondary'}
                      label={saved ? t('twins.boardSaved') : t('twins.saveBoard')}
                      onPress={async () => {
                        if (saved) {
                          await dropTwinBoard(twin.id, board.id);
                          showToast({ message: t('twins.boardUnsaved', { board: board.name }) });
                        } else {
                          await keepTwinBoard(twin.id, firstName, board);
                        }
                      }}
                    />
                  </View>
                  {saved ? (
                    <View style={[styles.savedNote, { backgroundColor: colors.accentWash }]}>
                      <Text variant="caption" style={[styles.flex, { color: colors.accentDeep }]}>
                        {t('twins.savedAs', { board: `${firstName} · ${board.name}` })}
                      </Text>
                      <Button
                        compact
                        variant="text"
                        label={t('common.view')}
                        onPress={() => router.navigate('/outfits')}
                      />
                    </View>
                  ) : null}
                  <Button
                    compact
                    variant="text"
                    label={t('twins.makeTheseLooks')}
                    onPress={notConnected}
                    style={styles.linkButton}
                  />
                </Card>
              );
            })}
          </View>
        ) : null}

        {isFriend && twin.looks.length > 0 ? (
          <View style={styles.section}>
            <Label>{t('twins.howTheyWear', { name: firstName })}</Label>
            {twin.looks.map((look) => {
              const mine = ownPiece(look.likeYour);
              return (
                <Card key={look.title} style={styles.card}>
                  <LookPieces pieces={look.pieces} />
                  <Text variant="body" style={styles.lookText}>
                    <Text variant="bodyStrong">{look.title}</Text>
                    {` · ${t('twins.likeYour', { piece: look.likeYour })}`}
                  </Text>
                  {mine ? (
                    <Button
                      compact
                      variant="text"
                      label={t('twins.tryWithMine', { piece: mine.name })}
                      onPress={() => router.push(`/garment/${mine.id}`)}
                      style={styles.linkButton}
                    />
                  ) : null}
                </Card>
              );
            })}
          </View>
        ) : null}

        {isFriend && twin.take ? (
          <Card style={styles.card}>
            <Text variant="bodyStrong">{t('twins.takeTitle', { name: firstName })}</Text>
            <Text variant="body" style={styles.lookText}>
              {t('twins.takeLiked', { count: twin.take.likedCount })}{' '}
              <Text variant="bodyStrong">{twin.take.outfitName}</Text>
              {`: \u201c${twin.take.quote}\u201d`}
            </Text>
            <Button
              compact
              variant="secondary"
              label={t('twins.askOpinion', { name: firstName })}
              onPress={notConnected}
              style={styles.linkButton}
            />
          </Card>
        ) : null}

        {!isFriend ? <RelationActions twin={twin} onChange={change} /> : null}

        {twin.relation !== 'blocked' ? (
          <Button
            variant="text"
            label={t('twins.block', { name: firstName })}
            accessibilityHint={t('twins.blockHint')}
            onPress={() => void change('blocked', t('twins.blockedToast', { name: twin.name }))}
            style={styles.block}
          />
        ) : null}

        <Text variant="caption" tone="muted" center>
          {t('twins.theyChose', { name: firstName })}
        </Text>
      </Screen>

      {isFriend ? (
        <View
          style={[
            styles.bar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.line,
              paddingBottom: insets.bottom + spacing.sm,
            },
          ]}
        >
          <Button
            variant="secondary"
            label={t('twins.theirPicks', { name: firstName })}
            onPress={() => router.navigate('/shop')}
          />
          <Button
            label={t('twins.planMatchingLook')}
            onPress={() => router.push({ pathname: '/plan', params: { with: twin.id } })}
            style={styles.flex}
          />
        </View>
      ) : null}
    </View>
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
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  content: { gap: spacing.lg },
  section: { gap: spacing.sm },
  diffChip: {
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    justifyContent: 'center',
  },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm2 },
  savedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingStart: spacing.md,
    borderRadius: radius.sm,
  },
  linkButton: { alignSelf: 'flex-start' },
  lookText: { fontSize: 14, lineHeight: 20 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.sm },
  headText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  card: { gap: spacing.sm2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  actions: { gap: spacing.sm },
  block: { alignSelf: 'center' },
});
