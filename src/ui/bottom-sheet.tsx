import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '../theme/tokens';
import { CloseIcon } from './icons';

type BottomSheetProps = {
  children: ReactNode;
  closeLabel: string;
  onClose: () => void;
};

/** A panel over the bottom of the screen. It is open while it is mounted. */
export function BottomSheet({
  children,
  closeLabel,
  onClose,
}: BottomSheetProps) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      {/* A tap outside closes; screen readers have the button below. */}
      <Pressable accessible={false} onPress={onClose} style={styles.scrim} />
      <SafeAreaView
        testID="bottom-sheet"
        edges={['bottom']}
        style={styles.sheet}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          hitSlop={theme.space.xs}
          onPress={onClose}
          style={styles.close}
        >
          <CloseIcon color={theme.color.icon.primary} size={20} />
        </Pressable>
        <View style={styles.content}>{children}</View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: theme.color.bg.scrim },
  sheet: {
    borderTopLeftRadius: theme.radius.card,
    borderTopRightRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  close: {
    alignSelf: 'flex-end',
    padding: theme.space.md,
    paddingBottom: 0,
  },
  content: { gap: theme.space.sm, padding: theme.space.md },
});
