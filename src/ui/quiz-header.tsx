import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { ChevronLeftIcon } from './icons';

type QuizHeaderProps = {
  /** 1-based. */
  step: number;
  total?: number;
  onBack: () => void;
};

export function QuizHeader({ step, total = 6, onBack }: QuizHeaderProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.header}>
      {step > 1 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('quiz.back')}
          accessibilityState={{ disabled: false }}
          hitSlop={theme.space.xs}
          onPress={onBack}
          style={[styles.glass, styles.back]}
        >
          <ChevronLeftIcon color={theme.color.icon.primary} size={20} />
        </Pressable>
      ) : (
        // Keeps the pill where it is on the later steps.
        <View style={styles.back} />
      )}
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: step }}
        style={[styles.glass, styles.pill]}
      >
        <View style={styles.track}>
          <View
            testID="progress-fill"
            style={[styles.fill, { width: `${(step / total) * 100}%` }]}
          />
        </View>
        <Text style={styles.count}>{t('quiz.progress', { step, total })}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    gap: theme.space.md,
    paddingVertical: theme.space.xs,
  },
  glass: {
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    height: 40,
    paddingHorizontal: theme.space.md,
  },
  track: {
    flex: 1,
    height: theme.space['2xs'],
    overflow: 'hidden',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.glass.fillStrong,
  },
  fill: {
    height: '100%',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.action.primary,
  },
  count: { ...theme.type.dataS, color: theme.color.text.secondary },
});
