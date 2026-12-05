/**
 * Add a garment by hand.
 *
 * Nothing is written until Save: the whole draft lives in this screen's state,
 * so backing out leaves the database untouched. That is the opposite of the
 * detail screen, which saves as you go — adding is a decision, editing is not.
 *
 * The Save button is never greyed out. Pressing it with the name empty marks
 * the field and says what is missing, which tells the user more than a dead
 * button does.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Screen } from '@/components/ui';
import { SCALE_DEFAULT, defaultTypeFor } from '@/constants/taxonomy';
import { GarmentFields, type GarmentFieldsValue } from '@/features/clothes/GarmentFields';
import { showToast } from '@/store/toast-store';
import { useWardrobeStore } from '@/store/wardrobe-store';
import { spacing } from '@/theme/tokens';

/** A blank garment: a top, mid-scale on both axes, nothing else assumed. */
function blankGarment(): GarmentFieldsValue {
  return {
    name: '',
    category: 'tops',
    type: defaultTypeFor('tops'),
    material: null,
    pattern: null,
    seasons: [],
    parts: [],
    tags: [],
    notes: null,
    formality: SCALE_DEFAULT,
    warmth: SCALE_DEFAULT,
  };
}

export default function NewGarmentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const addGarment = useWardrobeStore((state) => state.addGarment);

  const [draft, setDraft] = useState<GarmentFieldsValue>(blankGarment);
  const [showNameProblem, setShowNameProblem] = useState(false);
  const [saving, setSaving] = useState(false);

  const hasName = draft.name.trim().length > 0;

  const save = async () => {
    if (!hasName) {
      setShowNameProblem(true);
      return;
    }

    setSaving(true);
    try {
      const garment = await addGarment({ ...draft, name: draft.name.trim() });
      // Back to Clothes first, so the toast lands on the list the new piece
      // is now part of.
      router.back();
      showToast({ message: t('addItem.saved', { name: garment.name }) });
    } catch (error) {
      setSaving(false);
      showToast({
        message: t('common.retry'),
        detail: error instanceof Error ? error.message : undefined,
        tone: 'error',
      });
    }
  };

  const cancel = () => {
    const touched = hasName || draft.tags.length > 0 || draft.notes !== null;
    if (!touched) {
      router.back();
      return;
    }

    // A half-filled form is worth a confirmation; an untouched one is not.
    Alert.alert(t('addItem.discardTitle'), t('addItem.discardBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('addItem.discard'), style: 'destructive', onPress: () => router.back() },
    ]);
  };

  return (
    <Screen scroll footerHeight={96}>
      <GarmentFields
        value={draft}
        onChange={(patch) => {
          setDraft((current) => ({ ...current, ...patch }));
          if (patch.name !== undefined) setShowNameProblem(false);
        }}
        nameProblem={
          showNameProblem ? t('addItem.stillNeeded', { fields: t('addItem.needName') }) : undefined
        }
      />

      <View style={styles.actions}>
        <Button
          label={t('addItem.saveToClothes')}
          onPress={() => void save()}
          busy={saving}
          fullWidth
          missingReason={
            hasName ? undefined : t('addItem.stillNeeded', { fields: t('addItem.needName') })
          }
        />
        <Button label={t('common.cancel')} variant="text" onPress={cancel} fullWidth />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    paddingTop: spacing.xl,
    gap: spacing.xs,
  },
});
