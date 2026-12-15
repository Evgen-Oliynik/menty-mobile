import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { SignInSheet } from '../auth/sign-in-sheet';
import { useMe } from '../auth/use-me';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { LockIcon } from '../ui/icons';
import { Screen } from '../ui/screen';

/** What Calm, Pulse and Talk show until they are built. */
export function LockedScreen({ name }: { name: 'Calm' | 'Pulse' | 'Talk' }) {
  const { t } = useTranslation();
  const isAnonymous = useMe().data?.isAnonymous;
  const [signingIn, setSigningIn] = useState(false);
  const close = () => setSigningIn(false);

  return (
    <Screen edges={['top']}>
      <View style={styles.body}>
        <LockIcon color={theme.color.icon.secondary} size={32} />
        {isAnonymous !== undefined && (
          <Text accessibilityRole="header" style={styles.title}>
            {t(isAnonymous ? 'locked.title' : 'locked.soon', { name })}
          </Text>
        )}
      </View>
      {isAnonymous && (
        <View style={styles.actions}>
          <Button
            label={t('locked.button')}
            onPress={() => setSigningIn(true)}
          />
        </View>
      )}
      {signingIn && <SignInSheet onDone={close} onDismiss={close} />}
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
