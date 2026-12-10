import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { localTime } from '../shell/feed-date';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { BadgeCheckIcon } from '../ui/icons';

/** What comes after the last card. */
export function FeedEnd({ nextDeliversAt }: { nextDeliversAt: string }) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <View style={styles.card}>
      <BadgeCheckIcon
        color={theme.color.mood.good}
        checkColor={theme.color.text.onInverse}
        size={36}
      />
      <Text accessibilityRole="header" style={styles.title}>
        {t('feed.end.title')}
      </Text>
      <Text style={styles.body}>{t('feed.end.body')}</Text>
      <Button
        label={t('feed.end.talk')}
        onPress={() => router.navigate('/talk')}
      />
      <Text style={styles.next}>
        {t('feed.end.next', { time: localTime(nextDeliversAt) })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: theme.space.md,
    marginTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
    paddingTop: theme.space.xl * 2,
    paddingBottom: theme.space.xl,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  title: {
    ...theme.type.displayTitle,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  body: { ...theme.type.bodyM, color: theme.color.text.secondary },
  next: { ...theme.type.dataS, color: theme.color.text.secondary },
});
