import { useTranslation } from 'react-i18next';

import type { OnboardingAnswers } from '../api/generated/model';
import { SingleSelectStep } from './single-select-step';

const GOALS = ['sleep', 'anxiety', 'focus', 'not_sure'] as const;

export function Q4Step({ answer }: { answer: OnboardingAnswers['q4_goal'] }) {
  const { t } = useTranslation();
  return (
    <SingleSelectStep
      stepKey="q4_goal"
      title={t('quiz.q4.title')}
      subtitle={t('quiz.q4.subtitle')}
      options={GOALS.map((value) => ({
        value,
        label: t(`quiz.q4.options.${value}`),
      }))}
      saved={answer?.goal}
      toAnswer={(goal) => ({ goal })}
    />
  );
}
