import { Redirect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useOnboardingControllerGet } from '../../api/generated/endpoints';
import { Q1Step } from '../../onboarding/q1-step';
import { Q2Step } from '../../onboarding/q2-step';
import { Q3Step } from '../../onboarding/q3-step';
import { Q4Step } from '../../onboarding/q4-step';
import { Q5Step } from '../../onboarding/q5-step';
import { Q6Step } from '../../onboarding/q6-step';
import { QuizLayout } from '../../onboarding/quiz-layout';
import { QUIZ_KEYS, type QuizKey } from '../../onboarding/steps';
import { theme } from '../../theme/tokens';
import { Button } from '../../ui/button';

export default function QuizStep() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const stepKey = QUIZ_KEYS.find((k) => k === key);

  if (!stepKey) return <Redirect href={`/quiz/${QUIZ_KEYS[0]}`} />;
  return <Prefilled stepKey={stepKey} />;
}

/** A step starts from the saved answer, so it waits for the answers. */
function Prefilled({ stepKey }: { stepKey: QuizKey }) {
  const { t } = useTranslation();
  const { data, isError, isFetching, refetch } = useOnboardingControllerGet();

  if (!data) {
    return (
      <QuizLayout stepKey={stepKey}>
        <View style={styles.waiting}>
          {isError && !isFetching ? (
            <>
              <Text accessibilityRole="alert" style={styles.error}>
                {t('quiz.loadError')}
              </Text>
              <Button
                variant="secondary"
                label={t('quiz.retry')}
                onPress={() => void refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={theme.color.action.primary} />
          )}
        </View>
      </QuizLayout>
    );
  }

  if (stepKey === 'q1_drains')
    return <Q1Step answer={data.answers.q1_drains} />;
  if (stepKey === 'q3_topics')
    return <Q3Step answer={data.answers.q3_topics} />;
  if (stepKey === 'q4_goal') return <Q4Step answer={data.answers.q4_goal} />;
  if (stepKey === 'q5_hardest')
    return <Q5Step answer={data.answers.q5_hardest} />;
  if (stepKey === 'q6')
    return (
      <Q6Step
        minutes={data.answers.q6_minutes}
        format={data.answers.q6_format}
      />
    );
  return <Q2Step answer={data.answers.q2_phone_hours} />;
}

const styles = StyleSheet.create({
  waiting: { flexGrow: 1, justifyContent: 'center', gap: theme.space.md },
  error: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
});
