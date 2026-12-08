import { Pressable, StyleSheet, Text } from 'react-native';

import { theme } from '../theme/tokens';

type TileProps = {
  value: number;
  unit: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
};

/** One choice of a number, as wide as its share of the row. */
export function Tile({
  value,
  unit,
  selected,
  onPress,
  disabled = false,
}: TileProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.tile,
        selected && styles.tileSelected,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.value, selected && styles.textSelected]}>
        {value}
      </Text>
      <Text style={[styles.unit, selected && styles.textSelected]}>{unit}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['2xs'],
    minHeight: 88,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  tileSelected: { backgroundColor: theme.color.bg.brand },
  disabled: { opacity: 0.4 },
  value: { ...theme.type.displayUnit, color: theme.color.text.primary },
  unit: { ...theme.type.labelS, color: theme.color.text.secondary },
  textSelected: { color: theme.color.text.onBrand },
});
