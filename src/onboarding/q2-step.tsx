import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { OnboardingAnswers } from '../api/generated/model';
import { theme } from '../theme/tokens';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { AnswerStep, useSaveAnswer } from './answer-step';
import { HoursSlider } from './hours-slider';
import { DEFAULT_HOURS, MAX_HOURS, q2Estimate } from './q2';

export function Q2Step({
  answer,
}: {
  answer: OnboardingAnswers['q2_phone_hours'];
}) {
  const { t } = useTranslation();
  const { save, saving, failed } = useSaveAnswer('q2_phone_hours');
  const [hours, setHours] = useState(
    answer && 'hours' in answer ? answer.hours : DEFAULT_HOURS,
  );

  const { bucket, balanceStart } = q2Estimate(hours);
  const valueText = t(
    hours === MAX_HOURS ? 'quiz.q2.hoursMax' : 'quiz.q2.hours',
    { hours },
  );

  const stepper = (delta: -1 | 1) => {
    const disabled = delta < 0 ? hours === 0 : hours === MAX_HOURS;
    const Icon = delta < 0 ? MinusIcon : PlusIcon;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(delta < 0 ? 'quiz.q2.less' : 'quiz.q2.more')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setHours((current) => current + delta)}
        style={[styles.step, disabled && styles.disabled]}
      >
        <Icon color={theme.color.icon.primary} size={20} />
      </Pressable>
    );
  };

  return (
    <AnswerStep
      stepKey="q2_phone_hours"
      title={t('quiz.q2.title')}
      subtitle={t('quiz.q2.subtitle')}
      saving={saving}
      failed={failed}
      onNext={() => save({ hours })}
    >
      {/* A drag to the right on the slider must not swipe the screen away. */}
      <Stack.Screen options={{ fullScreenGestureEnabled: false }} />
      <View style={styles.body}>
        <View style={styles.copy}>
          <Text style={styles.line}>{t(`quiz.q2.line.${bucket}`)}</Text>
          <Text style={styles.balance}>
            {t('quiz.q2.balance', { balanceStart })}
          </Text>
        </View>

        <View style={styles.slider}>
          <HoursSlider
            hours={hours}
            valueText={valueText}
            onChange={setHours}
          />
          <View style={styles.captions}>
            <Text style={styles.guess}>{t('quiz.q2.guess')}</Text>
            <Text style={styles.hint}>{t('quiz.q2.hint')}</Text>
          </View>
        </View>

        <View style={styles.stepper}>
          {stepper(-1)}
          <Text testID="q2-value" style={styles.value}>
            {valueText}
          </Text>
          {stepper(1)}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: saving }}
          disabled={saving}
          hitSlop={theme.space.sm}
          onPress={() => save({ skipped: true })}
        >
          <Text style={styles.skip}>{t('quiz.q2.skip')}</Text>
        </Pressable>
      </View>
    </AnswerStep>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, justifyContent: 'center', gap: theme.space.xl },
  copy: { gap: theme.space['2xs'] },
  line: {
    ...theme.type.voiceS,
    textAlign: 'center',
    color: theme.color.text.brand,
  },
  balance: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
  slider: { gap: theme.space.xs },
  captions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: theme.space['2xs'],
  },
  guess: { ...theme.type.labelS, color: theme.color.text.brand },
  hint: { ...theme.type.labelS, color: theme.color.text.secondary },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.xl,
  },
  step: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  disabled: { opacity: 0.4 },
  value: {
    ...theme.type.displayValue,
    minWidth: 104,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  skip: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
});
