/**
 * Every editable field of a garment, in one place.
 *
 * Shared by "Add by hand" and by the detail screen, because the fields and
 * their rules are the same in both — only *when the change is committed*
 * differs. The caller owns the value and decides that: the add screen keeps it
 * in local state until Save, the detail screen writes each change straight to
 * SQLite.
 *
 * The component holds no garment state of its own, so it cannot drift from
 * whatever the caller has.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Chip,
  ChipGroup,
  GarmentGlyph,
  Icon,
  Label,
  ScaleField,
  Text,
  TextField,
  type ChipOption,
} from '@/components/ui';
import {
  CATEGORIES,
  CATEGORY_OF_TYPE,
  GARMENT_PARTS,
  MATERIALS,
  PATTERNS,
  SEASONS,
  TYPES_BY_CATEGORY,
  defaultTypeFor,
  tKey,
  type CategoryId,
  type GarmentPartId,
  type GarmentTypeId,
  type MaterialId,
  type PatternId,
  type SeasonId,
} from '@/constants/taxonomy';
import { CATEGORY_ART, SEASON_PATHS } from '@/features/clothes/clothesArt';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

/** The fields a user may edit. Counters and timestamps are not among them. */
export type GarmentFieldsValue = {
  name: string;
  category: CategoryId;
  type: GarmentTypeId;
  material: MaterialId | null;
  pattern: PatternId | null;
  seasons: SeasonId[];
  parts: GarmentPartId[];
  tags: string[];
  notes: string | null;
  formality: number;
  warmth: number;
};

export type GarmentFieldsProps = {
  value: GarmentFieldsValue;
  /** Called with only what changed, so the caller can patch rather than replace. */
  onChange: (patch: Partial<GarmentFieldsValue>) => void;
  /** Set when a save was attempted with the name empty. */
  nameProblem?: string;
  /** Drawn after "Details Genie found" — the detail screen puts laundry here,
   *  where the prototype has it. */
  afterDetails?: ReactNode;
};

/**
 * The fields sit straight on the page, each with its own label, in the
 * prototype's order: name, category, type, details found, then material,
 * pattern, seasons, the two scales, tags and notes. No cards: the page is one
 * form, and boxing each field made it read as eight separate ones.
 */
export function GarmentFields({ value, onChange, nameProblem, afterDetails }: GarmentFieldsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const categoryOptions = useMemo<ChipOption<CategoryId>[]>(
    () =>
      CATEGORIES.map((id) => ({
        value: id,
        label: t(tKey.category(id)),
        adornment: (
          <GarmentGlyph shape={CATEGORY_ART[id].shape} color={CATEGORY_ART[id].fill} size={18} />
        ),
      })),
    [t],
  );

  // Only the types belonging to the chosen category: a pair of shoes is never
  // a "t-shirt", and showing all 27 types would make that mistake possible.
  const typeOptions = useMemo<ChipOption<GarmentTypeId>[]>(
    () =>
      TYPES_BY_CATEGORY[value.category].map((id) => ({ value: id, label: t(tKey.type(id)) })),
    [t, value.category],
  );

  const materialOptions = useMemo<ChipOption<MaterialId>[]>(
    () => MATERIALS.map((id) => ({ value: id, label: t(tKey.material(id)) })),
    [t],
  );
  const patternOptions = useMemo<ChipOption<PatternId>[]>(
    () => PATTERNS.map((id) => ({ value: id, label: t(tKey.pattern(id)) })),
    [t],
  );
  const seasonOptions = useMemo<ChipOption<SeasonId>[]>(
    () =>
      SEASONS.map((id) => ({
        value: id,
        label: t(tKey.season(id)),
        adornment: (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path
              d={SEASON_PATHS[id]}
              stroke={colors.accentDeep}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        ),
      })),
    [t, colors.accentDeep],
  );
  const partOptions = useMemo<ChipOption<GarmentPartId>[]>(
    () => GARMENT_PARTS.map((id) => ({ value: id, label: t(tKey.part(id)) })),
    [t],
  );

  /**
   * Changing category can orphan the type, so the two move together: the type
   * is kept when it still belongs to the new category and reset when it does
   * not.
   */
  const changeCategory = (category: CategoryId | null) => {
    if (!category) return;
    const typeStillValid = CATEGORY_OF_TYPE[value.type] === category;
    onChange({
      category,
      type: typeStillValid ? value.type : defaultTypeFor(category),
    });
  };

  return (
    <View style={styles.sections}>
      <TextField
        label={t('garment.name')}
        value={value.name}
        onChangeText={(name) => onChange({ name })}
        placeholder={t('garment.namePlaceholder')}
        problem={nameProblem}
        autoCapitalize="sentences"
        returnKeyType="done"
      />

      <ChipGroup
        label={t('garment.category')}
        options={categoryOptions}
        value={value.category}
        onChange={changeCategory}
      />

      <ChipGroup
        label={t('garment.type')}
        options={typeOptions}
        value={value.type}
        onChange={(type) => type && onChange({ type })}
      />

      <View style={styles.field}>
        <ChipGroup
          mode="multi"
          label={t('garment.detailsFound')}
          options={partOptions}
          value={value.parts}
          onChange={(parts) => onChange({ parts })}
        />
        <Text variant="caption" tone="muted">
          {t('garment.detailsHint')}
        </Text>
      </View>

      {afterDetails}

      <View style={styles.field}>
        <ChipGroup
          label={t('garment.material')}
          options={materialOptions}
          value={value.material}
          onChange={(material) => onChange({ material })}
          clearable
        />
        <ChipGroup
          label={t('garment.pattern')}
          options={patternOptions}
          value={value.pattern}
          onChange={(pattern) => onChange({ pattern })}
          clearable
        />
        <Text variant="caption" tone="muted">
          {t('garment.tapToClear')}
        </Text>
      </View>

      <ChipGroup
        mode="multi"
        label={t('garment.seasons')}
        options={seasonOptions}
        value={value.seasons}
        onChange={(seasons) => onChange({ seasons })}
      />

      <ScaleField
        label={t('garment.formality')}
        value={value.formality}
        onChange={(formality) => onChange({ formality })}
        lowLabel={t('garment.formalityLow')}
        highLabel={t('garment.formalityHigh')}
        describeStep={(current, total) =>
          t('garment.scaleStep', { label: t('garment.formality'), current, total })
        }
      />

      <ScaleField
        label={t('garment.warmth')}
        value={value.warmth}
        onChange={(warmth) => onChange({ warmth })}
        lowLabel={t('garment.warmthLow')}
        highLabel={t('garment.warmthHigh')}
        describeStep={(current, total) =>
          t('garment.scaleStep', { label: t('garment.warmth'), current, total })
        }
      />

      <TagEditor tags={value.tags} onChange={(tags) => onChange({ tags })} />

      <TextField
        label={t('garment.notes')}
        value={value.notes ?? ''}
        onChangeText={(notes) => onChange({ notes: notes.length > 0 ? notes : null })}
        placeholder={t('garment.notesPlaceholder')}
        rows={3}
      />
    </View>
  );
}

/**
 * Free-text tags.
 *
 * The half-typed tag is local state — it is not part of the garment until the
 * user adds it, and committing every keystroke to SQLite would be wrong.
 */
function TagEditor({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');

  const add = () => {
    const tag = draft.trim();
    // Case-insensitive, because "Everyday" and "everyday" are one tag.
    const exists = tags.some((item) => item.toLowerCase() === tag.toLowerCase());
    if (tag.length === 0 || exists) {
      setDraft('');
      return;
    }
    onChange([...tags, tag]);
    setDraft('');
  };

  return (
    <View style={styles.tagWrap}>
      <Label>{t('garment.tags')}</Label>

      {tags.length > 0 ? (
        <View style={styles.tagRow}>
          {tags.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              selected
              // Tapping a tag removes it, so the label says so rather than
              // leaving a screen-reader user to guess.
              onPress={() => onChange(tags.filter((item) => item !== tag))}
              adornment={<Icon name="close" size={14} color={colors.onAccentSoft} />}
            />
          ))}
        </View>
      ) : (
        <Text variant="caption" tone="muted">
          {t('garment.noTags')}
        </Text>
      )}

      <View style={styles.tagInputRow}>
        <TextField
          label={t('garment.addTag')}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={add}
          placeholder={t('garment.tagPlaceholder')}
          returnKeyType="done"
          style={styles.tagInput}
        />
        <Button label={t('common.add')} variant="secondary" onPress={add} style={styles.tagAdd} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sections: { gap: spacing.lg },
  field: { gap: spacing.sm },
  tagWrap: { gap: spacing.sm },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs2,
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  tagInput: { flex: 1 },
  tagAdd: { marginBottom: spacing.xs },
});
