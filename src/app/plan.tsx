/**
 * Plan a matching look — dress in step with friends for one event.
 *
 * Laid out as the prototype lays it out: who and what it is for, how to match
 * (same colour, a theme, or most alike), the vibe and colour, a one-line
 * summary of the plan, then everyone's outfit and the replies.
 *
 * What runs here is everything the phone can do: choosing the event and the
 * friends, setting the plan, and building the user's own outfit for it from
 * their clothes. Friends' outfits come from their clothes, and votes and
 * swaps from them, which needs the service — so their cards say they are
 * waiting, and Send says plainly that it cannot send yet. Saving puts the
 * user's outfit on the event, which is real.
 */

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Chip,
  GarmentGlyph,
  Icon,
  Label,
  Screen,
  SegmentedControl,
  Sheet,
  Text,
  glyphForType,
} from '@/components/ui';
import type { StyleTwin } from '@/db/types';
import { SWATCHES } from '@/features/clothes/clothesArt';
import { buildOutfit } from '@/features/outfits/buildOutfit';
import { useDisplayName } from '@/features/profile/useDisplayName';
import { TwinAvatar } from '@/features/twins/TwinAvatar';
import { shortDate } from '@/lib/dates';
import { useHomeStore, usePlans, useStyleTwins } from '@/store/home-store';
import { useOutfitsStore } from '@/store/outfits-store';
import { usePreferencesStore } from '@/store/preferences-store';
import { useToastStore } from '@/store/toast-store';
import { useWholeWardrobe } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

/** Height of the bottom bar, above the safe area. */
const BAR_HEIGHT = 84;

type MatchMode = 'colour' | 'theme' | 'alike';
type ColourMode = 'any' | 'one';

/** The vibes, each with the formality it suggests. */
const VIBES = [
  { id: 'chic', formality: 70 },
  { id: 'smartCasual', formality: 50 },
  { id: 'minimal', formality: 45 },
  { id: 'earthy', formality: 35 },
  { id: 'monochrome', formality: 55 },
  { id: 'relaxed', formality: 20 },
] as const;

type VibeId = (typeof VIBES)[number]['id'];

export default function PlanScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ planId?: string; with?: string }>();

  const plans = usePlans();
  const friends = useStyleTwins();
  const homeStatus = useHomeStore((state) => state.status);
  const loadHome = useHomeStore((state) => state.load);
  const wardrobe = useWholeWardrobe();
  const rules = usePreferencesStore((state) => state.outfitRules);
  const saveNewOutfit = useOutfitsStore((state) => state.saveNewOutfit);
  const planOutfit = useOutfitsStore((state) => state.planOutfit);
  const showToast = useToastStore((state) => state.show);
  const myName = useDisplayName() ?? t('plan.you');

  useEffect(() => {
    if (homeStatus === 'idle') void loadHome();
  }, [homeStatus, loadHome]);

  const [planId, setPlanId] = useState<string | null>(params.planId ?? null);
  const [friendIds, setFriendIds] = useState<string[]>(params.with ? [params.with] : []);
  const [mode, setMode] = useState<MatchMode>('theme');
  const [vibes, setVibes] = useState<VibeId[]>(['chic']);
  const [custom, setCustom] = useState('');
  const [colourMode, setColourMode] = useState<ColourMode>('any');
  const [colour, setColour] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  // Until the user chooses, the plan is for the first group event, or else
  // the next event, with the friends already invited to it.
  const event =
    plans.find((plan) => plan.id === planId) ??
    plans.find((plan) => plan.isGroup) ??
    plans[0] ??
    null;
  const chosenFriends: StyleTwin[] = (
    friendIds.length > 0 ? friends.filter((twin) => friendIds.includes(twin.id)) : friends.slice(0, 2)
  ).slice(0, 4);

  const formality = Math.round(
    vibes.reduce((sum, id) => sum + (VIBES.find((vibe) => vibe.id === id)?.formality ?? 50), 0) /
      Math.max(1, vibes.length),
  );
  const mine = useMemo(
    () =>
      buildOutfit(wardrobe, {
        formality,
        rules,
        colour: mode === 'colour' || colourMode === 'one' ? colour : null,
      }),
    [wardrobe, formality, rules, mode, colourMode, colour],
  );

  const vibeLabels = vibes.map((id) => t(`plan.vibe_${id}`));
  const summary = [
    t(`plan.mode_${mode}`),
    vibeLabels.length ? vibeLabels.join(' + ') : null,
    custom.trim() || null,
    colour ? t(`colours.${SWATCHES.find((swatch) => swatch.hex === colour)?.id ?? 'custom'}`) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const names = chosenFriends.map((twin) => twin.name.split(' ')[0]).join(t('plan.and'));

  const saveMine = async () => {
    if (!event || mine.length === 0) return;
    setBusy(true);
    try {
      const outfit = await saveNewOutfit(t('plan.outfitName', { event: event.title }), mine.map((p) => p.id));
      await planOutfit(event.id, outfit.id);
      await loadHome();
      showToast({ message: t('plan.savedToEvent', { event: event.title }) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Screen scroll footerHeight={BAR_HEIGHT} contentStyle={styles.content}>
        <View style={styles.titleRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
            style={styles.back}
          >
            <View style={styles.flipped}>
              <Icon name="chevronEnd" size={22} color={colors.ink} />
            </View>
          </Pressable>
          <Text variant="title" accessibilityRole="header" style={styles.flex}>
            {t('plan.title')}
          </Text>
        </View>

        <View style={styles.who}>
          <View style={styles.avatars}>
            <View style={[styles.ring, { borderColor: colors.bg }]}>
              <TwinAvatar name={myName} size={36} />
            </View>
            {chosenFriends.map((twin) => (
              <View key={twin.id} style={[styles.ring, styles.overlap, { borderColor: colors.bg }]}>
                <TwinAvatar name={twin.name} size={36} />
              </View>
            ))}
          </View>
          <Text variant="body" style={styles.flex} numberOfLines={2}>
            <Text variant="bodyStrong">{event?.title ?? t('plan.noEvent')}</Text>
            {event
              ? ` · ${shortDate(event.plannedOn, i18n.language)}${names ? ` · ${t('plan.withNames', { names })}` : ''}`
              : ''}
          </Text>
          <Button variant="text" compact label={t('common.edit')} onPress={() => setEditing(true)} />
        </View>

        <View style={styles.section}>
          <Label>{t('plan.howMatch')}</Label>
          <SegmentedControl<MatchMode>
            value={mode}
            onChange={setMode}
            options={[
              { value: 'colour', label: t('plan.mode_colour') },
              { value: 'theme', label: t('plan.mode_theme') },
              { value: 'alike', label: t('plan.mode_alike') },
            ]}
          />
          <Text variant="caption" tone="muted">
            {t(`plan.modeHint_${mode}`)}
          </Text>
        </View>

        {mode !== 'alike' ? (
          <>
            <View style={styles.section}>
              <Label>{t('plan.vibe')}</Label>
              <Text variant="caption" tone="muted">
                {t('plan.vibeHint')}
              </Text>
              <View style={styles.chips}>
                {VIBES.map((vibe) => {
                  const on = vibes.includes(vibe.id);
                  return (
                    <Chip
                      key={vibe.id}
                      label={t(`plan.vibe_${vibe.id}`)}
                      selected={on}
                      onPress={() =>
                        setVibes((list) =>
                          on
                            ? list.filter((id) => id !== vibe.id)
                            : [...list, vibe.id].slice(-2),
                        )
                      }
                    />
                  );
                })}
              </View>
              <View style={[styles.describe, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <Text variant="small" tone="muted">
                  {t('genie.orDescribeIt')}
                </Text>
                <TextInput
                  value={custom}
                  onChangeText={setCustom}
                  placeholder={t('plan.describePlaceholder')}
                  placeholderTextColor={colors.inkMuted}
                  style={[styles.describeInput, { color: colors.ink }]}
                  accessibilityLabel={t('genie.orDescribeIt')}
                />
              </View>
            </View>

            <View style={styles.section}>
              <Label>{t('plan.colour')}</Label>
              <SegmentedControl<ColourMode>
                value={mode === 'colour' ? 'one' : colourMode}
                onChange={(value) => {
                  setColourMode(value);
                  if (value === 'any') setColour(null);
                }}
                options={[
                  { value: 'any', label: t('plan.colourAny') },
                  { value: 'one', label: t('plan.colourOne') },
                ]}
              />
              {mode === 'colour' || colourMode === 'one' ? (
                <View style={styles.swatches}>
                  {SWATCHES.slice(0, 10).map((swatch) => {
                    const on = colour === swatch.hex;
                    return (
                      <Pressable
                        key={swatch.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={t(`colours.${swatch.id}`)}
                        onPress={() => setColour(on ? null : swatch.hex)}
                        style={[
                          styles.swatch,
                          {
                            backgroundColor: swatch.hex,
                            borderColor: on ? colors.accent : colors.line,
                            borderWidth: on ? 3 : 1,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        <View style={[styles.summary, { backgroundColor: colors.accentWash }]} accessibilityRole="text">
          <Text variant="body" style={{ color: colors.accentDeep }}>
            <Text variant="bodyStrong" style={{ color: colors.accentDeep }}>
              {`${t('plan.planLabel')} `}
            </Text>
            {summary}
          </Text>
        </View>

        <View style={styles.section}>
          <Label>{t('plan.everyone')}</Label>

          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <View style={styles.personHead}>
              <TwinAvatar name={myName} size={36} />
              <Text variant="bodyStrong" style={styles.flex}>
                {t('plan.youLabel')}
              </Text>
              <View style={[styles.status, { backgroundColor: colors.accentWash }]}>
                <Text variant="caption" style={[styles.statusText, { color: colors.accentDeep }]}>
                  {mine.length >= 2 ? t('plan.ready') : t('plan.needsClothes')}
                </Text>
              </View>
            </View>
            <View style={styles.pieces}>
              {mine.map((piece) => (
                <View key={piece.id} style={[styles.mini, { backgroundColor: colors.surfaceSunken }]}>
                  <GarmentGlyph shape={glyphForType(piece.type)} color={piece.primaryColor ?? undefined} size={36} />
                </View>
              ))}
            </View>
            <Text variant="caption" tone="muted">
              {mine.map((piece) => piece.name).join(' · ')}
            </Text>
            {mine.length > 0 ? (
              <Button
                variant="text"
                compact
                label={t('plan.changeMine')}
                onPress={() => router.push({ pathname: '/style-item', params: { ids: mine[0]!.id } })}
                style={styles.start}
              />
            ) : null}
          </View>

          {chosenFriends.map((twin) => (
            <View key={twin.id} style={[styles.card, { backgroundColor: colors.surface }]}>
              <View style={styles.personHead}>
                <TwinAvatar name={twin.name} size={36} />
                <Text variant="bodyStrong" style={styles.flex}>
                  {twin.name}
                </Text>
                <View style={[styles.status, { backgroundColor: colors.sponsored }]}>
                  <Text variant="caption" style={[styles.statusText, { color: colors.onSponsored }]}>
                    {t('plan.waiting')}
                  </Text>
                </View>
              </View>
              <Text variant="caption" tone="muted">
                {t('plan.friendPending', { name: twin.name.split(' ')[0] })}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Label>{t('plan.replies')}</Label>
          <View style={[styles.replies, { borderColor: colors.line }]}>
            <Text variant="bodyStrong">{t('plan.repliesTitle')}</Text>
            <Text variant="caption" tone="muted">
              {t('plan.repliesBody', { names: names || t('plan.yourFriends') })}
            </Text>
          </View>
        </View>
      </Screen>

      <View
        style={[
          styles.bar,
          { backgroundColor: colors.surface, borderTopColor: colors.line, paddingBottom: insets.bottom + spacing.sm },
        ]}
      >
        <Button
          variant="secondary"
          label={t('plan.saveMine')}
          busy={busy}
          missingReason={!event || mine.length === 0 ? t('plan.saveMissing') : undefined}
          onPress={() => void saveMine()}
        />
        <Button
          label={names ? t('plan.sendTo', { names }) : t('plan.send')}
          onPress={() =>
            showToast({ message: t('plan.sendUnavailable'), detail: t('common.serviceNotConnected') })
          }
          style={styles.flex}
        />
      </View>

      <Sheet
        visible={editing}
        onClose={() => setEditing(false)}
        title={t('plan.editTitle')}
        footer={<Button fullWidth label={t('common.done')} onPress={() => setEditing(false)} />}
      >
        <Label>{t('plan.forEvent')}</Label>
        {plans.length === 0 ? (
          <Text variant="caption" tone="muted">
            {t('plan.noEventsHint')}
          </Text>
        ) : (
          <View style={styles.chips}>
            {plans.map((plan) => (
              <Chip
                key={plan.id}
                label={`${plan.title} · ${shortDate(plan.plannedOn, i18n.language)}`}
                selected={event?.id === plan.id}
                onPress={() => setPlanId(plan.id)}
              />
            ))}
          </View>
        )}
        <Label>{t('plan.withFriends')}</Label>
        {friends.length === 0 ? (
          <Text variant="caption" tone="muted">
            {t('outfits.shareNoFriends')}
          </Text>
        ) : (
          <View style={styles.chips}>
            {friends.map((twin) => {
              const on = chosenFriends.some((friend) => friend.id === twin.id);
              return (
                <Chip
                  key={twin.id}
                  label={twin.name}
                  selected={on}
                  onPress={() =>
                    setFriendIds((list) => {
                      const current = list.length > 0 ? list : chosenFriends.map((f) => f.id);
                      return on ? current.filter((id) => id !== twin.id) : [...current, twin.id];
                    })
                  }
                />
              );
            })}
          </View>
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  start: { alignSelf: 'flex-start' },
  content: { gap: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  back: { width: MIN_TOUCH_TARGET, height: MIN_TOUCH_TARGET, justifyContent: 'center', marginStart: -spacing.sm },
  flipped: { transform: [{ scaleX: -1 }] },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatars: { flexDirection: 'row' },
  ring: { borderRadius: 20, borderWidth: 2 },
  overlap: { marginStart: -spacing.sm },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  describe: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  describeInput: { flex: 1, minWidth: 0, fontSize: 15, paddingVertical: 0 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm2 },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  summary: { padding: spacing.md, borderRadius: radius.sm },
  card: { borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  personHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm2 },
  status: { borderRadius: 12, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  statusText: { fontSize: 12, fontWeight: '700' },
  pieces: { flexDirection: 'row', gap: 6 },
  mini: { flex: 1, height: 64, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center' },
  replies: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: spacing.lg,
    gap: spacing.xs,
  },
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
});
