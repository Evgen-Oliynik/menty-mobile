import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { OnboardingAnswers } from '../api/generated/model';
import { theme } from '../theme/tokens';
import { OptionRow } from '../ui/option-row';
import { AnswerStep, useSaveAnswer } from './answer-step';

type SingleSelectStepProps<Value extends string> = {
  stepKey: 'q4_goal' | 'q5_hardest';
  title: string;
  subtitle: string;
  options: readonly { value: Value; label: string }[];
  saved: Value | undefined;
  /** The answer as the API stores it. */
  toAnswer: (
    value: Value,
  ) => NonNullable<OnboardingAnswers['q4_goal' | 'q5_hardest']>;
};

/** One pick of several, saved with Next (Q4 and Q5). */
export function SingleSelectStep<Value extends string>({
  stepKey,
  options,
  saved,
  toAnswer,
  ...copy
}: SingleSelectStepProps<Value>) {
  const { save, saving, failed } = useSaveAnswer(stepKey);
  const [picked, setPicked] = useState<Value | undefined>(saved);

  return (
    <AnswerStep
      {...copy}
      stepKey={stepKey}
      saving={saving}
      failed={failed}
      nextDisabled={picked === undefined}
      onNext={() => picked !== undefined && save(toAnswer(picked))}
    >
      <View style={styles.options}>
        {options.map(({ value, label }) => (
          <OptionRow
            key={value}
            mode="single"
            label={label}
            selected={picked === value}
            onPress={() => setPicked(value)}
          />
        ))}
      </View>
    </AnswerStep>
  );
}

const styles = StyleSheet.create({
  options: { gap: theme.space.xs },
});
