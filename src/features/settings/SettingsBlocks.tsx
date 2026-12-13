/**
 * The two pieces every settings page is built from, so the pages read alike:
 * a labelled group, and a sheet that asks before doing something that cannot
 * be taken back.
 */

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Icon, Label, Sheet, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { SettingsGlyph, type SettingsIconName } from './SettingsIcon';

/** A labelled region of a settings page, with an optional note under it. */
export function SettingsGroup({
  label,
  note,
  children,
}: {
  label?: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.group}>
      {label ? <Label>{label}</Label> : null}
      {children}
      {note ? (
        <Text variant="caption" tone="muted">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The tinted note a page opens with when it has one thing worth knowing —
 * "photos stay on this phone". The accent wash keeps it tinted in dark mode
 * too, so it never reads as just another grey card.
 */
export function InsightCard({ icon, children }: { icon: SettingsIconName; children: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.insight, { backgroundColor: colors.accentWash }]}>
      <SettingsGlyph name={icon} size={22} color={colors.accentDeep} strokeWidth={2} />
      <Text variant="body" style={styles.insightText}>
        {children}
      </Text>
    </View>
  );
}

/** The trailing chevron for rows that open another page. */
export function Chevron() {
  const { colors } = useTheme();
  return <Icon name="chevronEnd" size={18} color={colors.inkMuted} />;
}

export type ConfirmSheetProps = {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  /** Says why the confirm button cannot be pressed yet, if it cannot. */
  missingReason?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
};

/**
 * Asks before an action. The cancel button names what is kept rather than
 * saying "Cancel", so the safe choice is as plain as the dangerous one.
 */
export function ConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  missingReason,
  destructive = false,
  busy = false,
  onConfirm,
  onClose,
  children,
}: ConfirmSheetProps) {
  const { t } = useTranslation();

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      footer={
        <View style={styles.actions}>
          <Button
            fullWidth
            variant={destructive ? 'destructive' : 'primary'}
            label={missingReason ?? confirmLabel}
            missingReason={missingReason}
            busy={busy}
            onPress={() => {
              if (!missingReason && !busy) onConfirm();
            }}
          />
          <Button fullWidth variant="text" label={t('common.cancel')} onPress={onClose} />
        </View>
      }
    >
      <Text variant="body">{body}</Text>
      {children}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm, paddingTop: spacing.lg },
  actions: { gap: spacing.xs },
  insight: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md2,
    borderRadius: radius.lg,
  },
  insightText: { flex: 1, fontSize: 14, lineHeight: 20 },
});
