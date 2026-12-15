import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { theme } from '../theme/tokens';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'inverse' | 'danger' | 'text' | 'link';
  disabled?: boolean;
  /** Work in progress: a spinner replaces the label and a press does nothing. */
  busy?: boolean;
  /** Drawn before the label. */
  icon?: ReactNode;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
  icon,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[styles.button, styles[variant], disabled && styles.disabled]}
    >
      {busy ? (
        <ActivityIndicator color={labelStyles[variant].color} />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, labelStyles[variant]]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: theme.space.xs,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: theme.space.xl,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.full,
  },
  primary: { backgroundColor: theme.color.action.primary },
  secondary: { backgroundColor: theme.color.action.secondary },
  inverse: { backgroundColor: theme.color.text.primary },
  danger: { backgroundColor: theme.color.action.secondary },
  text: {},
  link: {},
  disabled: { opacity: 0.4 },
  label: { ...theme.type.labelButton, textAlign: 'center' },
});

const labelStyles = StyleSheet.create({
  primary: { color: theme.color.text.onBrand },
  secondary: { color: theme.color.text.primary },
  inverse: { color: theme.color.text.onInverse },
  danger: { color: theme.color.text.danger },
  text: { color: theme.color.text.primary },
  link: { color: theme.color.text.secondary },
});
