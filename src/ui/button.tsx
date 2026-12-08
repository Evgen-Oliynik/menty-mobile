import { Pressable, StyleSheet, Text } from 'react-native';

import { theme } from '../theme/tokens';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'link';
  disabled?: boolean;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, styles[variant], disabled && styles.disabled]}
    >
      <Text style={[styles.label, labelStyles[variant]]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: theme.space.xl,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.full,
  },
  primary: { backgroundColor: theme.color.action.primary },
  secondary: { backgroundColor: theme.color.action.secondary },
  link: {},
  disabled: { opacity: 0.4 },
  label: { ...theme.type.labelButton, textAlign: 'center' },
});

const labelStyles = StyleSheet.create({
  primary: { color: theme.color.text.onBrand },
  secondary: { color: theme.color.text.primary },
  link: { color: theme.color.text.secondary },
});
