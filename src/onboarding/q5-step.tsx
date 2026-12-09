import { useTranslation } from 'react-i18next';

import type { OnboardingAnswers } from '../api/generated/model';
import { SingleSelectStep } from './single-select-step';

const TIMES = [
  'morning',
  'daytime',
  'evening',
  'late_night',
  'not_sure',
] as const;

export function Q5Step({
  answer,
}: {
  answer: OnboardingAnswers['q5_hardest'];
}) {
  const { t } = useTranslation();
  return (
    <SingleSelectStep
      stepKey="q5_hardest"
      title={t('quiz.q5.title')}
      subtitle={t('quiz.q5.subtitle')}
      options={TIMES.map((value) => ({
        value,
        label: t(`quiz.q5.options.${value}`),
      }))}
      saved={answer?.time}
      toAnswer={(time) => ({ time })}
    />
  );
}
