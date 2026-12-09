import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { LockIcon } from '../ui/icons';
import { Screen } from '../ui/screen';

/** What a tab shows to a user without an account. */
export function LockedScreen({ name }: { name: 'Calm' | 'Pulse' | 'Talk' }) {
  const { t } = useTranslation();

  return (
    <Screen edges={['top']}>
      <View style={styles.body}>
        <LockIcon color={theme.color.icon.secondary} size={32} />
        <Text accessibilityRole="header" style={styles.title}>
          {t('locked.title', { name })}
        </Text>
      </View>
      {/* Becomes the sign-in in the `auth` phase. */}
      <View style={styles.actions}>
        <Button label={t('locked.button')} disabled onPress={() => {}} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.md,
  },
  title: {
    ...theme.type.headingM,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  actions: { paddingVertical: theme.space.md },
});
