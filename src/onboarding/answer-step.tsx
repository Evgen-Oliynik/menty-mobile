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
import { QUIZ_KEYS } from './steps';

/** Saves one step's answer and only then moves to the next step. */
export function useSaveAnswer<Key extends 'q1_drains' | 'q2_phone_hours'>(
  key: Key,
) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutate, isPending, isError } = useOnboardingControllerSaveAnswer();

  const save = (answer: NonNullable<OnboardingAnswers[Key]>) =>
    mutate(
      { key, data: { answer } },
      {
        onSuccess: async () => {
          // A step opened again later is prefilled from this cache.
          const queryKey = getOnboardingControllerGetQueryKey();
          await queryClient.cancelQueries({ queryKey });
          queryClient.setQueryData<OnboardingResponse>(
            queryKey,
            (data) =>
              data && {
                ...data,
                answers: { ...data.answers, [key]: answer },
              },
          );
          router.push(`/quiz/${QUIZ_KEYS[QUIZ_KEYS.indexOf(key) + 1]}`);
        },
      },
    );

  return { save, saving: isPending, failed: isError };
}

type AnswerStepProps = {
  stepKey: 'q1_drains' | 'q2_phone_hours';
  title: string;
  subtitle: string;
  saving: boolean;
  failed: boolean;
  nextDisabled?: boolean;
  onNext: () => void;
  children: ReactNode;
};

export function AnswerStep({
  saving,
  failed,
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
            label={t('quiz.next')}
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
