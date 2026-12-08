import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { CheckIcon } from './icons';

type OptionRowProps = {
  label: string;
  /** `multi` shows a square checkbox, `single` a circle radio. */
  mode: 'multi' | 'single';
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

export function OptionRow({
  label,
  mode,
  selected,
  onPress,
  disabled = false,
}: OptionRowProps) {
  return (
    <Pressable
      accessibilityRole={mode === 'multi' ? 'checkbox' : 'radio'}
      accessibilityState={{ selected, checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.row,
        selected && styles.rowSelected,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>
        {label}
      </Text>
      <View
        testID="option-control"
        style={[
          styles.control,
          mode === 'multi' ? styles.checkbox : styles.radio,
          selected && styles.controlSelected,
        ]}
      >
        {selected && <CheckIcon color={theme.color.icon.active} size={14} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: 56,
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  rowSelected: { backgroundColor: theme.color.bg.brand },
  disabled: { opacity: 0.4 },
  label: { ...theme.type.bodyM, flex: 1, color: theme.color.text.primary },
  labelSelected: { color: theme.color.text.onBrand },
  control: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: theme.color.glass.fillStrong,
  },
  checkbox: { borderRadius: theme.radius.sm / 2 },
  radio: { borderRadius: theme.radius.full },
  controlSelected: {
    borderColor: theme.color.text.onBrand,
    backgroundColor: theme.color.text.onBrand,
  },
});
