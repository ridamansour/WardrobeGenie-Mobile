/**
 * Selecting several pieces at once, from "Select" in Clothes or by pressing
 * and holding a piece there.
 *
 * Laid out as the prototype lays it out: a tinted header that counts what is
 * selected, a three-column grid with a tick box on each piece, and an action
 * bar along the bottom — style these, laundry, edit season, delete. Every
 * action can be undone from its toast; delete asks first, because it also
 * takes the pieces out of saved outfits.
 */

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Chip,
  GarmentGlyph,
  Icon,
  Screen,
  Sheet,
  Text,
  glyphForType,
  type IconName,
} from '@/components/ui';
import { SEASONS, tKey, type SeasonId } from '@/constants/taxonomy';
import { ConfirmSheet } from '@/features/settings/SettingsBlocks';
import { dayOffset, shortDate } from '@/lib/dates';
import { useToastStore } from '@/store/toast-store';
import { useWardrobeStore, useWholeWardrobe } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

/** Height of the action bar, above the safe area. */
const BAR_HEIGHT = 72;

const LAUNDRY_DAYS = [1, 2, 3, 7] as const;

export default function SelectScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { first } = useLocalSearchParams<{ first?: string }>();

  const wardrobe = useWholeWardrobe();
  const editMany = useWardrobeStore((state) => state.editMany);
  const restoreMany = useWardrobeStore((state) => state.restoreMany);
  const removeMany = useWardrobeStore((state) => state.removeMany);
  const undoRemoveMany = useWardrobeStore((state) => state.undoRemoveMany);
  const showToast = useToastStore((state) => state.show);

  // Pressing and holding a piece in Clothes arrives with that piece ticked.
  const [selected, setSelected] = useState<string[]>(first ? [first] : []);
  const [sheet, setSheet] = useState<'laundry' | 'season' | 'delete' | null>(null);
  const [backIn, setBackIn] = useState<number>(2);
  const [seasons, setSeasons] = useState<SeasonId[]>([]);

  const n = selected.length;
  const allOn = n > 0 && n === wardrobe.length;

  const toggle = (id: string) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const putInLaundry = async () => {
    const ids = selected;
    const backOn = dayOffset(backIn);
    const previous = await editMany(ids, { inLaundry: true, laundryBackOn: backOn });
    setSheet(null);
    setSelected([]);
    showToast({
      message: t('select.laundryToast', {
        count: ids.length,
        date: shortDate(backOn, i18n.language),
      }),
      actionLabel: t('common.undo'),
      onAction: () => restoreMany(previous),
    });
  };

  const changeSeasons = async () => {
    const ids = selected;
    const previous = await editMany(ids, { seasons });
    setSheet(null);
    setSelected([]);
    showToast({
      message: t('select.seasonToast', { count: ids.length }),
      actionLabel: t('common.undo'),
      onAction: () => restoreMany(previous),
    });
  };

  const remove = async () => {
    const ids = selected;
    const snapshots = await removeMany(ids);
    setSheet(null);
    setSelected([]);
    showToast({
      message: t('select.deletedToast', { count: ids.length }),
      actionLabel: t('common.undo'),
      onAction: () => undoRemoveMany(snapshots),
    });
  };

  const actions: { key: string; icon: IconName; label: string; onPress: () => void; danger?: boolean }[] =
    [
      {
        key: 'style',
        icon: 'genie',
        label: t('select.styleThese'),
        onPress: () =>
          router.push({ pathname: '/style-item', params: { ids: selected.join(',') } }),
      },
      { key: 'laundry', icon: 'laundry', label: t('select.laundry'), onPress: () => setSheet('laundry') },
      {
        key: 'season',
        icon: 'sun',
        label: t('select.editSeason'),
        onPress: () => {
          const common = SEASONS.filter((season) =>
            wardrobe
              .filter((garment) => selected.includes(garment.id))
              .every((garment) => garment.seasons.includes(season)),
          );
          setSeasons(common);
          setSheet('season');
        },
      },
      {
        key: 'delete',
        icon: 'close',
        label: n > 0 ? t('select.deleteCount', { count: n }) : t('common.delete'),
        onPress: () => setSheet('delete'),
        danger: true,
      },
    ];

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={[styles.header, { backgroundColor: colors.accentSoft, paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={() => router.back()}
          style={styles.iconButton}
        >
          <Icon name="close" size={22} color={colors.ink} />
        </Pressable>
        <Text variant="title" style={styles.flex} accessibilityRole="header" accessibilityLiveRegion="polite">
          {n > 0 ? t('select.selected', { count: n }) : t('select.title')}
        </Text>
        <Button
          variant="text"
          compact
          label={allOn ? t('select.none') : t('select.all')}
          onPress={() => setSelected(allOn ? [] : wardrobe.map((garment) => garment.id))}
        />
      </View>

      <Screen scroll bleed underHeader footerHeight={BAR_HEIGHT} contentStyle={styles.content}>
        <Text variant="caption" tone="muted">
          {t('select.hint')}
        </Text>
        <View style={styles.grid}>
          {wardrobe.map((garment) => {
            const on = selected.includes(garment.id);
            return (
              <Pressable
                key={garment.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={garment.name}
                onPress={() => toggle(garment.id)}
                style={[
                  styles.card,
                  {
                    backgroundColor: on ? colors.accentWash : colors.surface,
                    borderColor: on ? colors.accent : 'transparent',
                  },
                ]}
              >
                <View style={[styles.pic, { backgroundColor: colors.surfaceSunken }]}>
                  {garment.imageUri ? (
                    <Image source={{ uri: garment.imageUri }} style={styles.picImage} contentFit="cover" />
                  ) : (
                    <GarmentGlyph
                      shape={glyphForType(garment.type)}
                      color={garment.primaryColor ?? undefined}
                      size={44}
                    />
                  )}
                  {garment.inLaundry && garment.laundryBackOn ? (
                    <View style={[styles.wash, { backgroundColor: colors.accent }]}>
                      <Text variant="caption" style={[styles.washText, { color: colors.onAccent }]}>
                        {t('select.back', { date: shortDate(garment.laundryBackOn, i18n.language) })}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.box,
                    on
                      ? { backgroundColor: colors.accent, borderWidth: 0 }
                      : { backgroundColor: 'rgba(255,255,255,0.9)', borderColor: colors.line },
                  ]}
                >
                  {on ? <Icon name="check" size={14} color={colors.onAccent} /> : null}
                </View>
                <Text variant="small" numberOfLines={1} style={styles.name}>
                  {garment.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Screen>

      <View
        style={[
          styles.bar,
          { backgroundColor: colors.surface, borderTopColor: colors.line, paddingBottom: insets.bottom + spacing.xs },
        ]}
      >
        {actions.map((action) => {
          const disabled = n === 0;
          const tint = disabled ? colors.inkMuted : action.danger ? colors.danger : colors.accentDeep;
          return (
            <Pressable
              key={action.key}
              accessibilityRole="button"
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={action.onPress}
              style={[styles.action, disabled && styles.disabled]}
            >
              <Icon name={action.icon} size={22} color={tint} />
              <Text variant="caption" style={[styles.actionLabel, { color: tint }]} numberOfLines={1}>
                {action.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Sheet
        visible={sheet === 'laundry'}
        onClose={() => setSheet(null)}
        title={t('select.laundryTitle', { count: n })}
        footer={
          <Button
            fullWidth
            label={t('select.backOn', { date: shortDate(dayOffset(backIn), i18n.language) })}
            onPress={() => void putInLaundry()}
          />
        }
      >
        <Text variant="body">{t('select.laundryBody')}</Text>
        <Text variant="bodyStrong">{t('select.backIn')}</Text>
        <View style={styles.chips}>
          {LAUNDRY_DAYS.map((days) => (
            <Chip
              key={days}
              label={t(`select.days_${days}`)}
              selected={backIn === days}
              onPress={() => setBackIn(days)}
            />
          ))}
        </View>
      </Sheet>

      <Sheet
        visible={sheet === 'season'}
        onClose={() => setSheet(null)}
        title={t('select.seasonTitle', { count: n })}
        footer={<Button fullWidth label={t('common.save')} onPress={() => void changeSeasons()} />}
      >
        <View style={styles.chips}>
          {SEASONS.map((season) => (
            <Chip
              key={season}
              label={t(tKey.season(season))}
              selected={seasons.includes(season)}
              onPress={() =>
                setSeasons((list) =>
                  list.includes(season) ? list.filter((s) => s !== season) : [...list, season],
                )
              }
            />
          ))}
        </View>
      </Sheet>

      <ConfirmSheet
        visible={sheet === 'delete'}
        destructive
        title={t('select.deleteTitle', { count: n })}
        body={t('select.deleteBody')}
        confirmLabel={t('common.delete')}
        onClose={() => setSheet(null)}
        onConfirm={() => void remove()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { gap: spacing.md, paddingHorizontal: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: {
    width: '31.8%',
    padding: spacing.xs2,
    gap: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 2,
  },
  pic: {
    height: 92,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  picImage: { width: '100%', height: '100%' },
  wash: {
    position: 'absolute',
    left: spacing.xs,
    bottom: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs2,
  },
  washText: { fontSize: 11, fontWeight: '700' },
  box: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 24,
    height: 24,
    borderRadius: radius.xs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { paddingHorizontal: 2 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  action: { flex: 1, alignItems: 'center', gap: spacing.xxs, minHeight: MIN_TOUCH_TARGET },
  actionLabel: { fontSize: 12, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
