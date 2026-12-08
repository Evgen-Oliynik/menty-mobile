import { useNavigation, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { QuizHeader } from '../ui/quiz-header';
import { Screen } from '../ui/screen';
import { QUIZ_KEYS, type QuizKey } from './steps';

type QuizLayoutProps = {
  stepKey: QuizKey;
  title?: string;
  subtitle?: string;
  children?: ReactNode;
  /** Stays at the bottom while the rest scrolls. */
  footer?: ReactNode;
};

export function QuizLayout({
  stepKey,
  title,
  subtitle,
  children,
  footer,
}: QuizLayoutProps) {
  const router = useRouter();
  const navigation = useNavigation();
  const index = QUIZ_KEYS.indexOf(stepKey);

  const back = () => {
    const previous = QUIZ_KEYS[index - 1];
    const state = navigation.getState();
    const below = state?.routes[state.index - 1]?.params;
    // A quiz resumed halfway has no previous step underneath it.
    if (below && 'key' in below && below.key === previous) router.back();
    else router.replace(`/quiz/${previous}`);
  };

  return (
    <Screen>
      <QuizHeader step={index + 1} total={QUIZ_KEYS.length} onBack={back} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {title && (
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        )}
        {children}
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </Screen>
  );
}

const styles = StyleSheet.create({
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
