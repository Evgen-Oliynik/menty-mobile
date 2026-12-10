import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { ArrowUpRightIcon, CheckIcon } from '../ui/icons';
import { minutes } from './minutes';

type ReaderEndProps = {
  /** An excerpt has only the Done button: it is not the whole piece. */
  fullText: boolean;
  lengthSec: number | null;
  source: string;
  done: boolean;
  /** Without it there is no Done button: the item is not in today's feed. */
  onToggleDone?: () => void;
  onOpenOriginal: () => void;
};

/** What follows the article. */
export function ReaderEnd({
  fullText,
  lengthSec,
  source,
  done,
  onToggleDone,
  onOpenOriginal,
}: ReaderEndProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.end, { paddingBottom: insets.bottom + theme.space.xl }]}
    >
      <View style={styles.divider} />
      {fullText && (
        <>
          <Text accessibilityRole="header" style={styles.title}>
            {t('reader.end.title')}
          </Text>
          <Text style={styles.spent}>
            {lengthSec
              ? t('reader.end.minutes', { count: minutes(lengthSec) })
              : t('reader.end.noLength')}
          </Text>
        </>
      )}
      {onToggleDone && (
        <Button
          label={t(done ? 'feed.done' : 'reader.end.markDone')}
          icon={
            done ? (
              <CheckIcon color={theme.color.icon.onBrand} size={18} />
            ) : undefined
          }
          onPress={onToggleDone}
        />
      )}
      {fullText && (
        <Pressable
          accessibilityRole="link"
          hitSlop={theme.space.xs}
          onPress={onOpenOriginal}
          style={styles.original}
        >
          <Text style={styles.originalLabel}>
            {t('reader.end.openOriginal', { source })}
          </Text>
          <ArrowUpRightIcon color={theme.color.icon.secondary} size={14} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  end: { gap: theme.space.md, paddingHorizontal: theme.space.md },
  divider: { height: 1, backgroundColor: theme.color.glass.fillStrong },
  title: {
    ...theme.type.voiceS,
    color: theme.color.text.primary,
    textAlign: 'center',
  },
  spent: {
    ...theme.type.bodyS,
    color: theme.color.text.secondary,
    textAlign: 'center',
  },
  original: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: theme.space.xs,
  },
  originalLabel: { ...theme.type.labelM, color: theme.color.text.secondary },
});
