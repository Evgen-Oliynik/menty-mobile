import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import {
  getOnboardingControllerGetQueryKey,
  useOnboardingControllerSaveAnswer,
} from '../api/generated/endpoints';
import type {
  OnboardingAnswers,
  OnboardingResponse,
} from '../api/generated/model';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { QuizLayout } from './quiz-layout';
import { QUIZ_KEYS, type QuizKey } from './steps';

/** Saves one step's answer and only then moves to the next step. */
export function useSaveAnswer<Key extends SingleKey>(key: Key) {
  const router = useRouter();
  const { mutate, isPending, isError } = useAnswerMutation();

  const save = (answer: NonNullable<OnboardingAnswers[Key]>) =>
    mutate(
      { key, data: { answer } },
      {
        onSuccess: () =>
          router.push(`/quiz/${QUIZ_KEYS[QUIZ_KEYS.indexOf(key) + 1]}`),
      },
    );

  return { save, saving: isPending, failed: isError };
}

/** The answer keys one screen saves by itself (Q6 saves two). */
type SingleKey =
  'q1_drains' | 'q2_phone_hours' | 'q3_topics' | 'q4_goal' | 'q5_hardest';

/** The save call, which also keeps the `GET /onboarding` cache current. */
export function useAnswerMutation() {
  const queryClient = useQueryClient();
  // Set when the hook is created, so it runs even once the step has unmounted
  // (Back mid-save). The per-call callback below only navigates.
  return useOnboardingControllerSaveAnswer({
    mutation: {
      onSuccess: async (_data, { key: savedKey, data: { answer } }) => {
        // A step opened again later is prefilled from this cache.
        const queryKey = getOnboardingControllerGetQueryKey();
        await queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData<OnboardingResponse>(
          queryKey,
          (data) =>
            data && {
              ...data,
              answers: { ...data.answers, [savedKey]: answer },
            },
        );
      },
    },
  });
}

type AnswerStepProps = {
  stepKey: QuizKey;
  title: string;
  subtitle: string;
  saving: boolean;
  failed: boolean;
  /** Defaults to "Next". */
  nextLabel?: string;
  nextDisabled?: boolean;
  onNext: () => void;
  children: ReactNode;
};

export function AnswerStep({
  saving,
  failed,
  nextLabel,
  nextDisabled,
  onNext,
  children,
  ...layout
}: AnswerStepProps) {
  const { t } = useTranslation();

  return (
    <QuizLayout
      {...layout}
      footer={
        <>
          {failed && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t('quiz.saveError')}
            </Text>
          )}
          <Button
            label={nextLabel ?? t('quiz.next')}
            busy={saving}
            disabled={nextDisabled}
            onPress={onNext}
          />
        </>
      }
    >
      {/* What is on screen stays what is being saved. */}
      <View pointerEvents={saving ? 'none' : 'auto'} style={styles.body}>
        {children}
      </View>
    </QuizLayout>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1 },
  error: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
});
