import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '../theme/tokens';

/** `edges` defaults to all four; a tab screen leaves the bottom to the tab bar. */
export function Screen({
  children,
  edges,
}: {
  children: ReactNode;
  edges?: readonly Edge[];
}) {
  return (
    <SafeAreaView edges={edges} style={styles.safeArea}>
      <View style={styles.content}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.color.bg.base },
  content: { flex: 1, paddingHorizontal: theme.space.md },
});
