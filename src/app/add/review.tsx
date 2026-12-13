/**
 * Step 2: check what was found, then save.
 *
 * The model is right most of the time and unsure some of the time, and the
 * screen is built around that split. Everything arrives ticked; the pieces it
 * was unsure about are gathered under "Needs a look" so the user can answer
 * only those and save. Reviewing nine rows one by one is work the app should
 * not ask for when it only has doubts about two.
 *
 * Nothing is written until Save, and Save writes every ticked row in one go,
 * then offers Undo — adding forty pieces and discovering one was wrong should
 * cost one tap, not forty.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  GarmentGlyph,
  glyphForType,
  Icon,
  Screen,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { ALL_TYPES, CATEGORY_OF_TYPE, tKey } from '@/constants/taxonomy';
import type { GarmentDraft } from '@/db/types';
import { keepCrop } from '@/services/detection';
import { EMBEDDER_ID } from '@/services/embedding';
import { useAddStore, useFound, useShots, type Found } from '@/store/add-store';
import { showToast } from '@/store/toast-store';
import { useWardrobeStore } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

type Segment = 'all' | 'flagged';

export default function ReviewScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  const shots = useShots();
  const found = useFound();
  const reading = useAddStore((state) => state.reading);
  const reset = useAddStore((state) => state.reset);
  const addGarment = useWardrobeStore((state) => state.addGarment);
  const removeGarment = useWardrobeStore((state) => state.removeGarment);

  const [segment, setSegment] = useState<Segment>('all');
  const [saving, setSaving] = useState(false);

  const flagged = found.filter((item) => !item.resolved);
  const rows = segment === 'all' ? found : flagged;
  const keeping = found.filter((item) => item.keep);
  const emptyShots = shots.filter((shot) => shot.status === 'read' && shot.found === 0).length;

  if (found.length === 0) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <EmptyState
          title={reading ? t('addItem.stillReading') : t('addItem.nothingFoundTitle')}
          body={reading ? t('addItem.stillReadingBody') : t('addItem.nothingFoundBody')}
        />

        {!reading ? (
          <Card size="lg" style={styles.block}>
            <Text variant="bodyStrong">{t('addItem.bestResultTitle')}</Text>
            {['tipOnePerPhoto', 'tipFlat', 'tipDaylight'].map((key) => (
              <Text key={key} variant="caption" tone="muted">
                {`• ${t(`addItem.${key}`)}`}
              </Text>
            ))}
          </Card>
        ) : null}

        <Button label={t('addItem.tryAnotherPhoto')} fullWidth onPress={() => router.back()} />
        <Button
          label={t('addItem.addByHandInstead')}
          variant="secondary"
          fullWidth
          onPress={() => router.replace('/garment/new')}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <Text variant="caption" tone="muted">
        {t('addItem.foundSummary', { pieces: found.length, photos: shots.length })}
        {flagged.length > 0 ? ` ${t('addItem.someNeedALook', { count: flagged.length })}` : ''}
      </Text>

      {flagged.length > 0 ? (
        <SegmentedControl<Segment>
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'all', label: t('addItem.allN', { count: found.length }) },
            { value: 'flagged', label: t('addItem.needsALookN', { count: flagged.length }) },
          ]}
        />
      ) : null}

      {rows.map((item) => (
        <FoundRow key={item.id} item={item} />
      ))}

      {rows.length === 0 ? (
        <Text variant="caption" tone="muted" center>
          {t('addItem.allAnswered')}
        </Text>
      ) : null}

      {emptyShots > 0 ? (
        <Text variant="caption" tone="muted">
          {t('addItem.skippedPhotos', { count: emptyShots })}
        </Text>
      ) : null}

      <Text variant="caption" tone="muted" center>
        {t('addItem.onThisPhone')}
      </Text>

      <Button
        label={t('addItem.saveN', { count: keeping.length })}
        fullWidth
        busy={saving}
        missingReason={keeping.length === 0 ? t('addItem.tickAtLeastOne') : undefined}
        onPress={async () => {
          if (keeping.length === 0 || saving) return;
          setSaving(true);

          // Each piece keeps its own crop as its photo; the whole shot only
          // when no crop could be made.
          const photos = await Promise.all(keeping.map((item) => keepCrop(item.detection?.cropUri)));

          const drafts: GarmentDraft[] = keeping.map((item, index) => ({
            name: t(tKey.type(item.type)),
            category: CATEGORY_OF_TYPE[item.type],
            type: item.type,
            primaryColor: item.primaryColor,
            parts: item.parts,
            imageUri: photos[index] ?? shots.find((shot) => shot.id === item.shotId)?.uri ?? null,
            embedding: item.detection?.embedding
              ? { model: EMBEDDER_ID, vector: item.detection.embedding }
              : null,
          }));

          const saved = await Promise.all(drafts.map((draft) => addGarment(draft)));
          setSaving(false);
          reset();

          showToast({
            message: t('addItem.addedToClothes', { count: saved.length }),
            actionLabel: t('common.undo'),
            // Undo removes exactly what this save added, by id — not "the
            // last N", which would eat anything added in between.
            onAction: async () => {
              await Promise.all(saved.map((garment) => removeGarment(garment.id)));
            },
          });

          router.dismissTo('/clothes');
        }}
      />
    </Screen>
  );
}

/** One found piece: tick it, and correct it if the model was unsure. */
function FoundRow({ item }: { item: Found }) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const toggleKeep = useAddStore((state) => state.toggleKeep);
  const patchFound = useAddStore((state) => state.patchFound);
  const shots = useShots();

  const shot = shots.find((candidate) => candidate.id === item.shotId);
  const category = CATEGORY_OF_TYPE[item.type];

  const meta = [
    t(tKey.category(category)),
    item.parts.length > 0
      ? item.parts.map((part) => t(tKey.part(part))).join(', ')
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // When the model was unsure, offer its own best guesses from the same
  // category — the alternatives a person would actually be choosing between.
  const alternatives = ALL_TYPES.filter(
    (type) => CATEGORY_OF_TYPE[type] === category && type !== item.type,
  ).slice(0, 3);

  return (
    <Card size="lg" style={styles.row}>
      <View style={styles.rowTop}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.keep }}
          accessibilityLabel={t(tKey.type(item.type))}
          onPress={() => toggleKeep(item.id)}
          style={[
            styles.check,
            {
              borderRadius: radius.xs,
              backgroundColor: item.keep ? colors.accent : 'transparent',
              borderColor: item.keep ? colors.accent : colors.line,
            },
          ]}
        >
          {item.keep ? <Icon name="check" size={16} color={colors.onAccent} /> : null}
        </Pressable>

        {item.detection?.cropUri || shot ? (
          <Image
            // The garment itself, cut out of the photo, not the whole photo.
            source={{ uri: item.detection?.cropUri ?? shot?.uri }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            style={[styles.thumb, { borderRadius: radius.xs, backgroundColor: colors.surfaceSunken }]}
          />
        ) : null}

        <View
          style={[styles.glyph, { backgroundColor: colors.surfaceSunken, borderRadius: radius.xs }]}
        >
          <GarmentGlyph
            shape={glyphForType(item.type)}
            color={item.primaryColor ?? undefined}
            size={26}
          />
        </View>

        <View style={styles.rowText}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {t(tKey.type(item.type))}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {meta}
          </Text>
          {!item.keep ? (
            <Text variant="caption" tone="muted">
              {t('addItem.skipped')}
            </Text>
          ) : null}
        </View>
      </View>

      {!item.resolved && item.keep ? (
        <View style={styles.question}>
          <Text variant="caption" tone="accent">
            {t('addItem.unsureQuestion', {
              type: t(tKey.type(item.type)),
              percent: Math.round((item.detection?.score ?? 0) * 100),
            })}
          </Text>

          <View style={styles.chips}>
            <Chip
              label={t('addItem.yesThatsRight')}
              onPress={() => patchFound(item.id, { resolved: true })}
            />
            {alternatives.map((type) => (
              <Chip
                key={type}
                label={t(tKey.type(type))}
                onPress={() => patchFound(item.id, { type, resolved: true })}
              />
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm2 },
  block: { gap: spacing.xs },

  row: { gap: spacing.sm },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  check: { width: 26, height: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: 56, height: 56 },
  glyph: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  name: { fontSize: 15 },

  question: { gap: spacing.xs2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
});
