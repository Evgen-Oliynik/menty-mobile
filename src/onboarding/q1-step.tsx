import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { OnboardingAnswers } from '../api/generated/model';
import { theme } from '../theme/tokens';
import { OptionRow } from '../ui/option-row';
import { AnswerStep, useSaveAnswer } from './answer-step';

const OPTIONS = ['news', 'social', 'work_chats', 'games', 'not_sure'] as const;
type Option = (typeof OPTIONS)[number];

export function Q1Step({ answer }: { answer: OnboardingAnswers['q1_drains'] }) {
  const { t } = useTranslation();
  const { save, saving, failed } = useSaveAnswer('q1_drains');
  // In pick order: the plan names the first drain.
  const [picked, setPicked] = useState<Option[]>(() => {
    if (!answer) return [];
    return 'notSure' in answer ? ['not_sure'] : answer.categories;
  });

  const toggle = (option: Option) =>
    setPicked((current) => {
      if (current.includes(option)) return current.filter((o) => o !== option);
      // "Not sure" is exclusive, both ways.
      if (option === 'not_sure') return [option];
      return [...current.filter((o) => o !== 'not_sure'), option];
    });

  return (
    <AnswerStep
      stepKey="q1_drains"
      title={t('quiz.q1.title')}
      subtitle={t('quiz.q1.subtitle')}
      saving={saving}
      failed={failed}
      nextDisabled={picked.length === 0}
      onNext={() =>
        save(
          picked.includes('not_sure')
            ? { notSure: true }
            : { categories: picked.filter((o) => o !== 'not_sure') },
        )
      }
    >
      <View style={styles.options}>
        {OPTIONS.map((option) => (
          <OptionRow
            key={option}
            mode="multi"
            label={t(`quiz.q1.options.${option}`)}
            selected={picked.includes(option)}
            onPress={() => toggle(option)}
          />
        ))}
      </View>
    </AnswerStep>
  );
}

const styles = StyleSheet.create({
  options: { gap: theme.space.xs },
});
