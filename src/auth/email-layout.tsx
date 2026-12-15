import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenHeader } from '../shell/screen-header';
import { theme } from '../theme/tokens';
import { Screen } from '../ui/screen';

type EmailLayoutProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Greys out the header Back. */
  backDisabled?: boolean;
  /** Stays at the bottom, above the keyboard. */
  footer: ReactNode;
};

/** The two email sign-in steps, laid out like a quiz step. */
export function EmailLayout({
  title,
  subtitle,
  children,
  backDisabled,
  footer,
}: EmailLayoutProps) {
  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScreenHeader backDisabled={backDisabled} />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
          {children}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export const emailStyles = StyleSheet.create({
  field: {
    ...theme.type.bodyM,
    // A line height pushes the text of an iOS field off centre.
    lineHeight: undefined,
    minHeight: 52,
    paddingHorizontal: theme.space.md,
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.bg.surface,
    color: theme.color.text.primary,
    textAlign: 'center',
  },
  error: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: theme.space.xl,
    paddingVertical: theme.space.md,
  },
  heading: { gap: theme.space.xs },
  title: {
    ...theme.type.displayTitle,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  subtitle: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
  footer: { gap: theme.space.sm, paddingVertical: theme.space.md },
});
