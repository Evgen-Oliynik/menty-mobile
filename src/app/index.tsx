import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useOnboardingControllerGet } from '../api/generated/endpoints';
import { QUIZ_KEYS } from '../onboarding/steps';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { Screen } from '../ui/screen';
import { Splash } from '../ui/splash';

/** The launch route: sends the user to where onboarding left off. */
export default function Gate() {
  const { t } = useTranslation();
  const { data, isError, refetch } = useOnboardingControllerGet();

  if (data?.completed) return <Redirect href="/feed" />;
  // Nothing answered yet: the intro comes first.
  if (data && data.nextKey === QUIZ_KEYS[0]) return <Redirect href="/intro" />;
  if (data) return <ResumeQuiz nextKey={data.nextKey ?? 'q6'} />;

  if (!isError) return <Splash />;
  return (
    <Screen>
      <View style={styles.error}>
        <Text accessibilityRole="alert" style={styles.message}>
          {t('gate.loadError')}
        </Text>
        <Button
          variant="secondary"
          label={t('gate.retry')}
          onPress={() => void refetch()}
        />
      </View>
    </Screen>
  );
}

/**
 * Opens the quiz at `nextKey` with the steps before it underneath, so system
 * Back (hardware button, edge swipe) steps back like the header's Back does.
 */
function ResumeQuiz({ nextKey }: { nextKey: (typeof QUIZ_KEYS)[number] }) {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const steps = QUIZ_KEYS.slice(0, QUIZ_KEYS.indexOf(nextKey) + 1);
    router.replace(`/quiz/${steps[0]}`);
    for (const key of steps.slice(1)) router.push(`/quiz/${key}`);
  }, [nextKey, router]);

  return <Splash />;
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', gap: theme.space.md },
  message: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
});
