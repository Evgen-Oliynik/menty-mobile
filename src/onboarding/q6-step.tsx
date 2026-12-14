import { useNavigation, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { useQueryClient } from '@tanstack/react-query';

import {
  getOnboardingControllerPlanQueryKey,
  getSettingsControllerGetQueryKey,
  useOnboardingControllerComplete,
} from '../api/generated/endpoints';
import type {
  OnboardingAnswers,
  OnboardingAnswersQ6Format,
  OnboardingAnswersQ6Minutes,
} from '../api/generated/model';
import { ApiError } from '../api/http';
import { noteFeedChanged, raiseFeedNotice } from '../sources/sources-change';
import { theme } from '../theme/tokens';
import { OptionRow } from '../ui/option-row';
import { Tile } from '../ui/tile';
import { AnswerStep, useAnswerMutation } from './answer-step';
import { QUIZ_KEYS, type QuizKey } from './steps';

const MINUTES = [5, 15, 30] as const;
const DEFAULT_MINUTES = 15;
const FORMATS = ['read', 'listen', 'watch', 'do', 'not_sure'] as const;
type Format = OnboardingAnswersQ6Format['format'];

/** The first quiz step with an answer missing, from `onboarding_incomplete`. */
function firstMissing(error: unknown): QuizKey | undefined {
  if (!(error instanceof ApiError) || error.code !== 'onboarding_incomplete') {
    return undefined;
  }
  const missing = error.details?.missing;
  if (!Array.isArray(missing)) return undefined;
  // `q6_minutes` and `q6_format` are one screen, `q6`.
  const steps = missing.map((key) => String(key).replace(/^q6_.*/, 'q6'));
  return QUIZ_KEYS.find((key) => steps.includes(key));
}

export function Q6Step({
  minutes: savedMinutes,
  format: savedFormat,
}: {
  minutes: OnboardingAnswers['q6_minutes'];
  format: OnboardingAnswers['q6_format'];
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const save = useAnswerMutation();
  const complete = useOnboardingControllerComplete();
  const [minutes, setMinutes] = useState<OnboardingAnswersQ6Minutes['minutes']>(
    savedMinutes?.minutes ?? DEFAULT_MINUTES,
  );
  const [format, setFormat] = useState<Format | undefined>(savedFormat?.format);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Save both parts, complete, then show the plan.
  const finish = async (chosen: Format) => {
    setFailed(false);
    setBusy(true);
    try {
      await save.mutateAsync({
        key: 'q6_minutes',
        data: { answer: { minutes } },
      });
      await save.mutateAsync({
        key: 'q6_format',
        data: { answer: { format: chosen } },
      });
      const plan = await complete.mutateAsync(undefined);
      // Changed answers rebuild today's feed.
      if (plan.feedWillUpdate) {
        noteFeedChanged(queryClient);
        raiseFeedNotice();
      }
      // Adjust reaches the quiz from the plan: show the new plan, not the old.
      queryClient.setQueryData(getOnboardingControllerPlanQueryKey(), plan);
      // The answers summary in Settings is stale now.
      await queryClient.invalidateQueries({
        queryKey: getSettingsControllerGetQueryKey(),
      });
      // Opened from Settings, the quiz returns there, not to the plan.
      const fromSettings = navigation
        .getState()
        ?.routes.some((route) => route.name === 'settings');
      if (fromSettings) router.dismissTo('/settings');
      else router.dismissTo('/plan');
    } catch (error) {
      const missing = firstMissing(error);
      if (missing) router.push(`/quiz/${missing}`);
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnswerStep
      stepKey="q6"
      title={t('quiz.q6.title')}
      subtitle={t('quiz.q6.subtitle')}
      saving={busy}
      failed={failed}
      nextLabel={t('quiz.seePlan')}
      nextDisabled={format === undefined}
      onNext={() => format !== undefined && void finish(format)}
    >
      <View style={styles.tiles}>
        {MINUTES.map((value) => (
          <Tile
            key={value}
            value={value}
            unit={t('quiz.q6.unit')}
            selected={minutes === value}
            onPress={() => setMinutes(value)}
          />
        ))}
      </View>
      <Text accessibilityRole="header" style={styles.formatTitle}>
        {t('quiz.q6.formatTitle')}
      </Text>
      <View style={styles.grid}>
        {FORMATS.map((value) => (
          <View
            key={value}
            style={value === 'not_sure' ? styles.full : styles.half}
          >
            <OptionRow
              mode="single"
              label={t(`quiz.q6.options.${value}`)}
              selected={format === value}
              onPress={() => setFormat(value)}
            />
          </View>
        ))}
      </View>
    </AnswerStep>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: theme.space.xs },
  formatTitle: {
    ...theme.type.headingM,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.xs },
  half: { flexGrow: 1, flexBasis: '45%' },
  full: { flexBasis: '100%' },
});
