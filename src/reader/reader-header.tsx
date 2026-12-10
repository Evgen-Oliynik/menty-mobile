import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { ChevronLeftIcon } from '../ui/icons';

export const HEADER_HEIGHT = 48;

type ReaderHeaderProps = {
  top: number;
  onBack: () => void;
  /** The pill and Aa, once there is an article. */
  article?: {
    /** How much is read, from 0 to 1. A preview has no pill. */
    progress: number | null;
    lengthSec: number | null;
    onTextSize?: () => void;
  };
};

/** Floats over the article. */
export function ReaderHeader({ top, onBack, article }: ReaderHeaderProps) {
  const { t } = useTranslation();

  return (
    <View pointerEvents="box-none" style={[styles.header, { top }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('reader.back')}
        onPress={onBack}
        style={styles.round}
      >
        <ChevronLeftIcon color={theme.color.icon.primary} size={20} />
      </Pressable>
      {article && (
        <>
          {article.progress === null ? (
            <View style={styles.gap} />
          ) : (
            <Pill progress={article.progress} lengthSec={article.lengthSec} />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('reader.textSize.button')}
            accessibilityState={{ disabled: !article.onTextSize }}
            disabled={!article.onTextSize}
            onPress={article.onTextSize}
            style={styles.round}
          >
            <Text style={styles.textSize}>{t('reader.textSize.sample')}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function Pill({
  progress,
  lengthSec,
}: {
  progress: number;
  lengthSec: number | null;
}) {
  const { t } = useTranslation();
  const percent = Math.round(progress * 100);
  let label: string | null = null;
  if (lengthSec) {
    label =
      progress >= 1
        ? t('reader.finished')
        : t('reader.minutesLeft', {
            count: Math.ceil((lengthSec * (1 - progress)) / 60),
          });
  }

  return (
    <View style={styles.pill}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('reader.progress')}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={styles.track}
      >
        <View style={[styles.bar, { width: `${percent}%` }]} />
      </View>
    </View>
  );
}

const glass = {
  borderWidth: 1,
  borderColor: theme.color.glass.fillStrong,
  borderRadius: theme.radius.full,
  backgroundColor: theme.color.bg.scrim,
};

const styles = StyleSheet.create({
  header: {
    position: 'absolute',
    left: theme.space.md,
    right: theme.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
  },
  round: {
    ...glass,
    width: HEADER_HEIGHT,
    height: HEADER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gap: { flex: 1 },
  textSize: { ...theme.type.bodyM, color: theme.color.text.primary },
  pill: {
    ...glass,
    flex: 1,
    height: HEADER_HEIGHT,
    justifyContent: 'center',
    gap: theme.space.xs,
    paddingHorizontal: theme.space.md,
  },
  label: {
    ...theme.type.labelM,
    color: theme.color.text.primary,
    textAlign: 'center',
  },
  track: {
    height: 3,
    overflow: 'hidden',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.glass.fillStrong,
  },
  bar: { height: '100%', backgroundColor: theme.color.action.primary },
});
