/**
 * Settings › Outfit rules — pieces Genie must include, may add, or must skip.
 *
 * Laid out as the prototype lays it out: a tinted summary card with the rules
 * in words, a one-line legend, then one card per category with its picture,
 * opening to a row per type with the three choices beside the type's name.
 *
 * The rules are per garment type, using the detector's own 27 types, so a rule
 * means exactly what the camera recognises. Optional is the absence of a rule
 * and is not stored. Every change can be undone from the toast.
 */

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { GarmentGlyph, Screen, Text, type GlyphName } from '@/components/ui';
import {
  CATEGORIES,
  TYPES_BY_CATEGORY,
  tKey,
  type CategoryId,
  type GarmentTypeId,
} from '@/constants/taxonomy';
import { usePreferencesStore } from '@/store/preferences-store';
import { NEVER_ALWAYS, type OutfitRules } from '@/store/settings-types';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

type Choice = 'always' | 'optional' | 'never';

const CHOICES: readonly Choice[] = ['always', 'optional', 'never'];

/** Each category's picture and fill, from the prototype. */
const CATEGORY_ART: Record<CategoryId, { shape: GlyphName; fill: string }> = {
  tops: { shape: 'shirt', fill: '#8fb0dc' },
  bottoms: { shape: 'trousers', fill: '#e3d5b8' },
  onePiece: { shape: 'dress', fill: '#22315a' },
  outerwear: { shape: 'jacket', fill: '#556b2f' },
  shoes: { shape: 'shoe', fill: '#ffffff' },
  headNeck: { shape: 'headCovering', fill: '#e3d5b8' },
  accessories: { shape: 'bag', fill: '#c9a27a' },
};

export default function OutfitRulesScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const rules = usePreferencesStore((state) => state.outfitRules);
  const setRules = usePreferencesStore((state) => state.setOutfitRules);
  const showToast = useToastStore((state) => state.show);

  // Groups with a rule in them start open, so the user sees their own rules.
  const [open, setOpen] = useState<Partial<Record<CategoryId, boolean>>>(() =>
    Object.fromEntries(
      CATEGORIES.map((category) => [
        category,
        TYPES_BY_CATEGORY[category].some((type) => rules[type] !== undefined),
      ]),
    ),
  );

  const typeName = (type: GarmentTypeId) => t(tKey.type(type));

  const choose = (type: GarmentTypeId, choice: Choice) => {
    if (choice === 'always' && NEVER_ALWAYS.includes(type)) {
      showToast({ message: t('outfitRules.cannotAlways', { type: typeName(type) }) });
      return;
    }
    if ((rules[type] ?? 'optional') === choice) return;
    const previous = rules;
    const next: OutfitRules = { ...rules };
    if (choice === 'optional') delete next[type];
    else next[type] = choice;
    setRules(next);
    showToast({
      message: t(`outfitRules.toast_${choice}`, { type: typeName(type) }),
      actionLabel: t('common.undo'),
      onAction: () => setRules(previous),
    });
  };

  const listOf = (rule: 'always' | 'never') => {
    const types = (Object.keys(rules) as GarmentTypeId[]).filter((type) => rules[type] === rule);
    return types.length > 0 ? types.map(typeName).join(', ') : t('outfitRules.nothingYet');
  };

  return (
    <Screen scroll underHeader contentStyle={styles.content}>
      <Text variant="body" tone="muted">
        {t('outfitRules.intro')}
      </Text>

      <View style={[styles.summary, { backgroundColor: colors.accentWash }]}>
        <Text variant="bodyStrong" accessibilityRole="header">
          {t('outfitRules.yourRules')}
        </Text>
        <Text variant="body" style={styles.summaryLine}>
          <Text variant="bodyStrong">{`${t('outfitRules.alwaysLabel')} `}</Text>
          {listOf('always')}
        </Text>
        <Text variant="body" style={styles.summaryLine}>
          <Text variant="bodyStrong">{`${t('outfitRules.neverLabel')} `}</Text>
          {listOf('never')}
        </Text>
        <Text variant="caption" style={{ color: colors.accentDeep }}>
          {t('outfitRules.structureNote')}
        </Text>
      </View>

      <View style={styles.legend}>
        {CHOICES.map((choice) => (
          <Text key={choice} variant="caption" tone="muted">
            <Text variant="caption" style={[styles.legendKey, { color: colors.ink }]}>
              {t(`outfitRules.${choice}`)}
            </Text>
            {` · ${t(`outfitRules.legend_${choice}`)}`}
          </Text>
        ))}
      </View>

      {CATEGORIES.map((category) => {
        const types = TYPES_BY_CATEGORY[category] as readonly GarmentTypeId[];
        const always = types.filter((type) => rules[type] === 'always').length;
        const never = types.filter((type) => rules[type] === 'never').length;
        const isOpen = open[category] === true;
        const art = CATEGORY_ART[category];
        const summary = [
          t('outfitRules.typeCount', { count: types.length }),
          always > 0 ? t('outfitRules.alwaysCount', { count: always }) : null,
          never > 0 ? t('outfitRules.neverCount', { count: never }) : null,
          always === 0 && never === 0 ? t('outfitRules.allOptional') : null,
        ]
          .filter(Boolean)
          .join(' · ');

        return (
          <View
            key={category}
            style={[styles.group, { backgroundColor: colors.surface, borderRadius: radius.md }]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={`${t(tKey.category(category))}, ${summary}`}
              onPress={() => setOpen((state) => ({ ...state, [category]: !isOpen }))}
              style={styles.groupHead}
            >
              <View style={[styles.art, { backgroundColor: colors.surfaceSunken }]}>
                <GarmentGlyph shape={art.shape} color={art.fill} size={28} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t(tKey.category(category))}</Text>
                <Text variant="caption" tone="muted">
                  {summary}
                </Text>
              </View>
              <Svg
                width={16}
                height={16}
                viewBox="0 0 24 24"
                style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}
              >
                <Path
                  d="M6 9l6 6 6-6"
                  stroke={colors.inkMuted}
                  strokeWidth={2}
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            </Pressable>

            {isOpen
              ? types.map((type) => (
                  <View key={type} style={[styles.typeRow, { borderTopColor: colors.lineSoft }]}>
                    <Text variant="body" style={styles.typeName}>
                      {typeName(type)}
                    </Text>
                    <RuleSegments
                      label={typeName(type)}
                      value={rules[type] ?? 'optional'}
                      alwaysAllowed={!NEVER_ALWAYS.includes(type)}
                      onChange={(choice) => choose(type, choice)}
                    />
                  </View>
                ))
              : null}
          </View>
        );
      })}

      <Text variant="caption" tone="muted">
        {t('outfitRules.neverNote')}
      </Text>
    </Screen>
  );
}

/**
 * The three choices as a compact segmented control that sits beside the type
 * name. Never, when chosen, is drawn in the danger colour so a page of rules
 * shows what is excluded at a glance.
 */
function RuleSegments({
  label,
  value,
  alwaysAllowed,
  onChange,
}: {
  label: string;
  value: Choice;
  alwaysAllowed: boolean;
  onChange: (choice: Choice) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.track, { backgroundColor: colors.surfaceSunken }]}
    >
      {CHOICES.map((choice) => {
        const on = value === choice;
        const disabled = choice === 'always' && !alwaysAllowed;
        return (
          <Pressable
            key={choice}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            onPress={() => onChange(choice)}
            hitSlop={{ top: 5, bottom: 5 }}
            style={[styles.segment, on && { backgroundColor: colors.surface }]}
          >
            <Text
              variant="small"
              style={[
                styles.segmentText,
                {
                  color: on
                    ? choice === 'never'
                      ? colors.danger
                      : colors.ink
                    : colors.inkMuted,
                  opacity: disabled ? 0.45 : 1,
                },
              ]}
            >
              {t(`outfitRules.${choice}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  summary: { gap: spacing.sm, padding: spacing.md2, borderRadius: radius.md },
  summaryLine: { fontSize: 14, lineHeight: 20 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xxs },
  legendKey: { fontWeight: '700' },
  group: { overflow: 'hidden' },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingHorizontal: spacing.md2,
    paddingVertical: spacing.sm,
  },
  art: {
    width: 40,
    height: 40,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET + spacing.sm,
    paddingHorizontal: spacing.md2,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  typeName: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 18 },
  track: {
    flexDirection: 'row',
    width: 204,
    padding: 3,
    gap: 2,
    borderRadius: radius.sm,
    flexShrink: 0,
  },
  segment: {
    flex: 1,
    height: 34,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 12 },
});
