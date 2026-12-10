import { useEffect, useEffectEvent } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';

export const SNACKBAR_MS = 5000;

type SnackbarProps = {
  message: string;
  action?: { label: string; onPress: () => void };
  /** How far above the screen's bottom edge, if not just over it. */
  bottom?: number;
  /** Called after `SNACKBAR_MS`, and after the action. */
  onDismiss: () => void;
};

/**
 * A short message over the bottom of the screen. Give each message its own
 * `key`: the time starts when it mounts.
 */
export function Snackbar({
  message,
  action,
  bottom,
  onDismiss,
}: SnackbarProps) {
  const expire = useEffectEvent(onDismiss);
  useEffect(() => {
    const timer = setTimeout(() => expire(), SNACKBAR_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.bar, bottom !== undefined && { bottom }]}
    >
      <Text style={styles.message}>{message}</Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          hitSlop={theme.space.sm}
          onPress={() => {
            action.onPress();
            onDismiss();
          }}
        >
          <Text style={styles.action}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: theme.space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    padding: theme.space.md,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  message: {
    ...theme.type.bodyS,
    flex: 1,
    color: theme.color.text.primary,
  },
  action: { ...theme.type.labelM, color: theme.color.text.brand },
});
