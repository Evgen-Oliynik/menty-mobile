import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { UserIcon } from '../ui/icons';

/** The first letter of the name, or a generic glyph without one. */
export function Avatar({ name }: { name?: string | null }) {
  const letter = name?.trim().charAt(0).toUpperCase();
  return (
    <View style={styles.circle}>
      {letter ? (
        <Text style={styles.letter}>{letter}</Text>
      ) : (
        <UserIcon color={theme.color.icon.onBrand} size={18} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.brand,
  },
  letter: { ...theme.type.labelM, color: theme.color.text.onBrand },
});
