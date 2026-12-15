import { StyleSheet, Text, View } from 'react-native';

import { nameOf, useMe } from '../auth/use-me';
import { theme } from '../theme/tokens';
import { UserIcon } from '../ui/icons';

/** The first letter of the name, else of the email, or a generic glyph. */
export function Avatar({ size = 36 }: { size?: number }) {
  // By code point: an emoji is not cut in half.
  const [first] = nameOf(useMe().data) ?? '';
  const letter = first?.toUpperCase();
  return (
    <View style={[styles.circle, { width: size, height: size }]}>
      {letter ? (
        <Text style={[styles.letter, size > 36 && styles.letterLarge]}>
          {letter}
        </Text>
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
  letterLarge: theme.type.headingL,
});
