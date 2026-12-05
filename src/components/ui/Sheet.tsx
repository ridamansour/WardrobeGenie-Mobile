/**
 * A bottom sheet.
 *
 * Used where the prototype draws a modal dialog over the page: filters, and
 * explanations that are too long for a toast. A sheet rather than a pushed
 * screen because the user is adjusting the page behind it, not leaving it.
 *
 * Built on React Native's own `Modal`, so the platform supplies the things a
 * hand-rolled overlay gets wrong: it traps focus, it announces itself to the
 * screen reader as a dialog, and Android's back button closes it.
 */

import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { Text } from './Text';

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  /** Shown as the sheet's heading, and used as its accessible name. */
  title: string;
  /** A control in the heading row, e.g. "Reset". */
  headerAction?: ReactNode;
  /** Pinned under the content, outside the scroll area. */
  footer?: ReactNode;
  children: ReactNode;
};

export function Sheet({
  visible,
  onClose,
  title,
  headerAction,
  footer,
  children,
}: SheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      // Android's hardware back button, which must dismiss a sheet rather than
      // leave the tab.
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      <View style={styles.root}>
        {/* The scrim closes the sheet. It carries a label because on a screen
            reader it is the only thing above the dialog. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          style={[styles.scrim, { backgroundColor: colors.overlay }]}
        />

        <View
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bg,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              paddingBottom: insets.bottom + spacing.xxl,
            },
          ]}
        >
          <View
            // Decorative: the drag handle the user recognises, not a control.
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.grip, { backgroundColor: colors.line }]}
          />

          <View style={styles.header}>
            <Text variant="title" accessibilityRole="header" style={styles.headerTitle}>
              {title}
            </Text>
            {headerAction}
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            // The sheet is at most two thirds of the screen, so a long body
            // scrolls inside it instead of covering the page completely.
            style={styles.scroll}
          >
            {children}
          </ScrollView>

          {footer}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },

  sheet: {
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    maxHeight: '82%',
    gap: spacing.sm,
  },
  grip: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
  },

  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerTitle: { flex: 1, fontSize: 22 },

  scroll: { flexGrow: 0 },
  content: { gap: spacing.sm, paddingBottom: spacing.sm },
});
