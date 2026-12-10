import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';

type SegmentedFilterProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedFilter<T extends string>({
  options,
  value,
  onChange,
}: SegmentedFilterProps<T>) {
  return (
    <View style={styles.bar}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.selected]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    padding: theme.space['2xs'],
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.full,
  },
  selected: { backgroundColor: theme.color.action.secondary },
  label: { ...theme.type.labelM, color: theme.color.text.secondary },
  selectedLabel: { color: theme.color.text.primary },
});
