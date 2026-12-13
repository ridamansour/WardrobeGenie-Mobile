/**
 * Add by hand — a garment typed in rather than photographed.
 *
 * Laid out as the prototype lays it out: name and category first, marked as
 * the only two that are required; then colour swatches, pattern, fit,
 * seasons and formality, each one tap; then an optional photo. The button
 * says what is still missing rather than greying out, and saving ends on a
 * confirmation that offers "Add another" — someone adding by hand is usually
 * adding several.
 *
 * The photo, when given, is copied into the app's own documents folder: the
 * picker's copy lives in a cache the system may clear.
 */

import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Chip,
  GarmentGlyph,
  Icon,
  Label,
  Screen,
  Text,
  TextField,
  glyphForType,
} from '@/components/ui';
import {
  CATEGORIES,
  GARMENT_FITS,
  PATTERNS,
  SEASONS,
  TYPES_BY_CATEGORY,
  defaultTypeFor,
  tKey,
  type CategoryId,
  type GarmentFitId,
  type GarmentTypeId,
  type PatternId,
  type SeasonId,
} from '@/constants/taxonomy';
import {
  CATEGORY_ART,
  FORMALITY_STEPS,
  SEASON_PATHS,
  SWATCHES,
  type FormalityStep,
} from '@/features/clothes/clothesArt';
import { saveGarmentEmbedding } from '@/db/repositories/embeddings';
import { EMBEDDER_ID, embedPhoto, embedderStatus } from '@/services/embedding';
import { showToast } from '@/store/toast-store';
import { useWardrobeStore } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

/** Height of the pinned save bar, above the safe area. */
const FOOTER_HEIGHT = 96;

type Draft = {
  name: string;
  category: CategoryId | null;
  type: GarmentTypeId | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  showSecond: boolean;
  pattern: PatternId;
  fit: GarmentFitId;
  seasons: SeasonId[];
  formality: FormalityStep;
  photoUri: string | null;
};

const BLANK: Draft = {
  name: '',
  category: null,
  type: null,
  primaryColor: null,
  secondaryColor: null,
  showSecond: false,
  pattern: 'solid',
  fit: 'regular',
  seasons: [],
  formality: 'casual',
  photoUri: null,
};

export default function NewGarmentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const addGarment = useWardrobeStore((state) => state.addGarment);
  const total = useWardrobeStore((state) => state.all.length);

  const [draft, setDraft] = useState<Draft>(BLANK);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedName, setSavedName] = useState<string | null>(null);

  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  const hasName = draft.name.trim().length > 0;
  const missing = [
    hasName ? null : t('addItem.needName'),
    draft.category ? null : t('addItem.needCategory'),
  ].filter((item): item is string => item !== null);

  const colourName = (hex: string | null) =>
    hex ? t(`colours.${SWATCHES.find((swatch) => swatch.hex === hex)?.id ?? 'custom'}`) : null;

  const pickPhoto = async (source: 'camera' | 'library') => {
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast({ message: t(source === 'camera' ? 'addItem.needsCamera' : 'addItem.needsLibrary') });
      return;
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return;
    try {
      const destination = new File(Paths.document, `garment-${Date.now()}.jpg`);
      await new File(asset.uri).copy(destination);
      set({ photoUri: destination.uri });
    } catch {
      showToast({ message: t('addItem.photoFailed'), tone: 'error' });
    }
  };

  const save = async () => {
    setTried(true);
    if (missing.length > 0 || !draft.category) return;
    setSaving(true);
    try {
      const garment = await addGarment({
        name: draft.name.trim(),
        category: draft.category,
        type: draft.type ?? defaultTypeFor(draft.category),
        primaryColor: draft.primaryColor,
        secondaryColor: draft.showSecond ? draft.secondaryColor : null,
        pattern: draft.pattern,
        fit: draft.fit,
        seasons: draft.seasons,
        formality: FORMALITY_STEPS.find((step) => step.id === draft.formality)?.value ?? 50,
        imageUri: draft.photoUri,
      });
      setSavedName(garment.name);
      // A photo taken for this one piece is all garment, so the whole frame
      // is embedded. In the background: the vector is for the stylist, and
      // the user should not wait on it to see their piece saved.
      if (draft.photoUri) void embedSavedPhoto(garment.id, draft.photoUri);
    } catch (error) {
      showToast({
        message: t('common.retry'),
        detail: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (savedName) {
    return (
      <View style={[styles.saved, { backgroundColor: colors.bg, paddingBottom: insets.bottom + spacing.xl }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={[styles.savedCheck, { backgroundColor: colors.accent }]}>
          <Icon name="check" size={32} color={colors.onAccent} />
        </View>
        <Text variant="display">{t('addItem.savedTitle', { name: savedName })}</Text>
        <Text variant="body" tone="muted">
          {t('addItem.youHaveNow', { count: total })}
        </Text>
        <View style={styles.savedButtons}>
          <Button
            variant="secondary"
            label={t('addItem.addAnother')}
            onPress={() => {
              setDraft(BLANK);
              setTried(false);
              setSavedName(null);
            }}
            style={styles.flex}
          />
          <Button label={t('common.done')} onPress={() => router.back()} style={styles.flex} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.fill}>
      <Stack.Screen
        options={{
          title: t('addItem.byHand'),
          headerRight: () => (
            <Button variant="text" compact label={t('common.cancel')} onPress={() => router.back()} />
          ),
        }}
      />
      <Screen scroll underHeader footerHeight={FOOTER_HEIGHT} contentStyle={styles.content}>
        <Field label={t('addItem.name')} required>
          <TextField
            label={t('addItem.name')}
            value={draft.name}
            onChangeText={(name) => set({ name })}
            placeholder={t('addItem.namePlaceholder')}
            autoCapitalize="sentences"
            problem={tried && !hasName ? t('addItem.nameProblem') : undefined}
          />
        </Field>

        <Field label={t('addItem.category')} required>
          <View style={styles.chips}>
            {CATEGORIES.map((category) => {
              const art = CATEGORY_ART[category];
              return (
                <Chip
                  key={category}
                  label={t(tKey.category(category))}
                  selected={draft.category === category}
                  adornment={<GarmentGlyph shape={art.shape} color={art.fill} size={20} />}
                  onPress={() =>
                    set({ category, type: defaultTypeFor(category) })
                  }
                />
              );
            })}
          </View>
          {tried && !draft.category ? (
            <Text variant="caption" tone="danger" accessibilityRole="alert">
              {t('addItem.categoryProblem')}
            </Text>
          ) : null}
          {draft.category ? (
            <View style={styles.chips}>
              {TYPES_BY_CATEGORY[draft.category].map((type) => (
                <Chip
                  key={type}
                  label={t(tKey.type(type))}
                  selected={draft.type === type}
                  adornment={<GarmentGlyph shape={glyphForType(type)} size={18} />}
                  onPress={() => set({ type })}
                />
              ))}
            </View>
          ) : null}
        </Field>

        <Field
          label={t('addItem.mainColour')}
          hint={colourName(draft.primaryColor) ?? t('addItem.colourOptional')}
        >
          <Swatches value={draft.primaryColor} onChange={(primaryColor) => set({ primaryColor })} />
          <View style={styles.chips}>
            <Chip
              label={t('addItem.secondColour')}
              selected={draft.showSecond}
              onPress={() => set({ showSecond: !draft.showSecond, secondaryColor: null })}
            />
          </View>
          {draft.showSecond ? (
            <>
              <Text variant="caption" tone="muted">
                {t('addItem.secondColourIs', {
                  colour: colourName(draft.secondaryColor) ?? t('addItem.pickOne'),
                })}
              </Text>
              <Swatches
                value={draft.secondaryColor}
                onChange={(secondaryColor) => set({ secondaryColor })}
              />
            </>
          ) : null}
        </Field>

        <Field label={t('addItem.pattern')}>
          <View style={styles.chips}>
            {PATTERNS.map((pattern) => (
              <Chip
                key={pattern}
                label={t(tKey.pattern(pattern))}
                selected={draft.pattern === pattern}
                onPress={() => set({ pattern })}
              />
            ))}
          </View>
        </Field>

        <Field label={t('addItem.fit')}>
          <Segments
            value={draft.fit}
            onChange={(fit) => set({ fit })}
            options={GARMENT_FITS.map((fit) => ({ value: fit, label: t(`settingsProfile.fit_${fit}`) }))}
          />
        </Field>

        <Field label={t('addItem.seasons')}>
          <View style={styles.chips}>
            {SEASONS.map((season) => {
              const on = draft.seasons.includes(season);
              return (
                <Chip
                  key={season}
                  label={t(tKey.season(season))}
                  selected={on}
                  adornment={
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                      <Path
                        d={SEASON_PATHS[season]}
                        stroke={colors.accentDeep}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  }
                  onPress={() =>
                    set({
                      seasons: on
                        ? draft.seasons.filter((value) => value !== season)
                        : [...draft.seasons, season],
                    })
                  }
                />
              );
            })}
          </View>
        </Field>

        <Field label={t('addItem.formality')}>
          <Segments
            value={draft.formality}
            onChange={(formality) => set({ formality })}
            options={FORMALITY_STEPS.map((step) => ({
              value: step.id,
              label: t(`addItem.formality_${step.id}`),
              icon: <GarmentGlyph shape={step.shape} color={step.fill} size={18} />,
            }))}
          />
        </Field>

        {draft.photoUri ? (
          <View style={styles.photoRow}>
            <Image
              source={{ uri: draft.photoUri }}
              style={[styles.photo, { borderRadius: radius.sm }]}
              contentFit="cover"
              accessibilityLabel={t('addItem.photoAdded')}
            />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('addItem.photoAdded')}</Text>
              <Button
                variant="text"
                compact
                label={t('common.remove')}
                onPress={() => set({ photoUri: null })}
                style={styles.start}
              />
            </View>
          </View>
        ) : (
          <View style={styles.photoChoices}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void pickPhoto('camera')}
              style={styles.photoLink}
            >
              <Icon name="camera" size={20} color={colors.accentDeep} />
              <Text variant="small" tone="accent">
                {t('addItem.addPhotoOptional')}
              </Text>
            </Pressable>
            <Button
              variant="text"
              compact
              label={t('addItem.fromGallery')}
              onPress={() => void pickPhoto('library')}
            />
          </View>
        )}
      </Screen>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.bg,
            borderTopColor: colors.line,
            paddingBottom: insets.bottom + spacing.md,
          },
        ]}
      >
        {tried && missing.length > 0 ? (
          <Text variant="caption" accessibilityRole="alert" tone="danger">
            {t('addItem.stillNeeded', { fields: missing.join(', ') })}
          </Text>
        ) : null}
        <Button
          fullWidth
          busy={saving}
          label={t('addItem.saveToClothes')}
          onPress={() => void save()}
        />
      </View>
    </View>
  );
}

/** A labelled field, with "Required" on the right when it is. */
function Field({
  label,
  hint,
  required = false,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.field}>
      <View style={styles.fieldHead}>
        <Label style={styles.flex}>
          {label}
          {hint ? <Text variant="caption" tone="muted">{` · ${hint}`}</Text> : null}
        </Label>
        {required ? (
          <Text variant="caption" tone="muted">
            {t('addItem.required')}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** The twelve colours as round swatches, six to a row. */
function Swatches({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (hex: string | null) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.swatches}>
      {SWATCHES.map((swatch) => {
        const on = value === swatch.hex;
        return (
          <Pressable
            key={swatch.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={t(`colours.${swatch.id}`)}
            onPress={() => onChange(on ? null : swatch.hex)}
            hitSlop={4}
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
  );
}

/** A segmented control whose options may carry a small picture. */
function Segments<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; icon?: React.ReactNode }[];
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, on && { backgroundColor: colors.surface }]}
          >
            {option.icon}
            <Text variant="small" style={{ color: on ? colors.ink : colors.inkMuted }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  start: { alignSelf: 'flex-start' },
  content: { gap: spacing.lg },
  field: { gap: spacing.sm },
  fieldHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
  },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  track: { flexDirection: 'row', gap: 2, padding: spacing.xs, borderRadius: radius.sm },
  segment: {
    flex: 1,
    height: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xs,
  },
  photoChoices: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  photoLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
  },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: 72, height: 72 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  saved: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  savedCheck: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedButtons: { flexDirection: 'row', gap: spacing.sm },
});

/** Best effort: a piece without a vector is still a piece. */
async function embedSavedPhoto(garmentId: string, uri: string): Promise<void> {
  if (!embedderStatus().available) return;
  try {
    const vector = await embedPhoto(uri);
    if (vector) await saveGarmentEmbedding(garmentId, { model: EMBEDDER_ID, vector });
  } catch {
    // Nothing to tell the user: they asked to save a piece, and it is saved.
  }
}
