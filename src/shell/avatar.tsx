import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { UserIcon } from '../ui/icons';

/** The first letter of the name, or a generic glyph without one. */
export function Avatar({
  name,
  size = 36,
}: {
  name?: string | null;
  size?: number;
}) {
  const letter = name?.trim().charAt(0).toUpperCase();
  return (
    <View style={[styles.circle, { width: size, height: size }]}>
      {letter ? (
        <Text style={styles.letter}>{letter}</Text>
      ) : (
        <UserIcon
          color={theme.color.icon.onBrand}
          size={Math.round(size / 2)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.brand,
  },
  letter: { ...theme.type.labelM, color: theme.color.text.onBrand },
});
