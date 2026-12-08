import { StyleSheet, View } from 'react-native';

import { theme } from '../theme/tokens';
import { Logo } from './logo';

/** Shown while the app launches. No text: it renders before the fonts load. */
export function Splash() {
  return (
    <View testID="splash" style={styles.screen}>
      <Logo />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.bg.base,
  },
});
