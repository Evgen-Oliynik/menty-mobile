import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  authControllerSignInWithApple,
  authControllerSignInWithGoogle,
} from '../api/generated/endpoints';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { AppleIcon, GoogleIcon } from '../ui/icons';
import { Logo } from '../ui/logo';
import { completeSignIn } from './complete-sign-in';
import { openEmailSignIn } from './email-return';
import {
  appleAvailable,
  googleConfigured,
  signInWithApple,
  signInWithGoogle,
} from './providers';

/** Each resolves to `null` when the user cancelled. */
const signIns = {
  apple: async () => {
    const body = await signInWithApple();
    return body && authControllerSignInWithApple(body);
  },
  google: async () => {
    const body = await signInWithGoogle();
    return body && authControllerSignInWithGoogle(body);
  },
};

type SignInSheetProps = {
  /** Adds the "Not now" link, which dismisses. */
  allowNotNow?: boolean;
  /** Signed in, and still the same user. */
  onDone: () => void;
  onDismiss: () => void;
};

/** "Keep your plan.": every way to sign in. It is open while it is mounted. */
export function SignInSheet({
  allowNotNow = false,
  onDone,
  onDismiss,
}: SignInSheetProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const focused = useIsFocused();
  const [showApple, setShowApple] = useState(false);
  const [signingIn, setSigningIn] = useState<keyof typeof signIns | null>(null);
  const [failed, setFailed] = useState(false);
  const busy = signingIn !== null;

  useEffect(() => {
    void appleAvailable().then(setShowApple);
  }, []);

  const signIn = async (provider: keyof typeof signIns) => {
    setSigningIn(provider);
    setFailed(false);
    try {
      const response = await signIns[provider]();
      if (response) await completeSignIn(response, queryClient, onDone);
    } catch {
      setFailed(true);
    }
    setSigningIn(null);
  };

  // A sign-in under way would still finish after the sheet had gone.
  const dismiss = () => {
    if (!busy) onDismiss();
  };

  return (
    // A modal stays above every route, so it hides while the email screens
    // are open. It stays mounted, for `onDone` and for coming back.
    <Modal visible={focused} animationType="slide" onRequestClose={dismiss}>
      {/* The photo of the design goes behind this: see the README. */}
      <SafeAreaView style={styles.screen}>
        {/* The way out without "Not now": a tap above the card. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('signIn.close')}
          onPress={dismiss}
          style={styles.above}
        >
          <Logo />
        </Pressable>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('signIn.title')}
          </Text>
          <Text style={styles.body}>{t('signIn.body')}</Text>
          <View style={styles.providers}>
            {showApple && (
              <Button
                variant="inverse"
                label={t('signIn.apple')}
                icon={
                  <AppleIcon color={theme.color.text.onInverse} size={20} />
                }
                busy={signingIn === 'apple'}
                disabled={signingIn === 'google'}
                onPress={() => void signIn('apple')}
              />
            )}
            {googleConfigured() && (
              <Button
                variant="inverse"
                label={t('signIn.google')}
                icon={<GoogleIcon size={18} />}
                busy={signingIn === 'google'}
                disabled={signingIn === 'apple'}
                onPress={() => void signIn('google')}
              />
            )}
          </View>
          {failed && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t('signIn.error')}
            </Text>
          )}
          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.or}>{t('signIn.or')}</Text>
            <View style={styles.line} />
          </View>
          <Button
            variant="text"
            label={t('signIn.email')}
            disabled={busy}
            onPress={() => openEmailSignIn(pathname, onDone)}
          />
          {allowNotNow && (
            <Button
              variant="link"
              label={t('signIn.notNow')}
              disabled={busy}
              onPress={onDismiss}
            />
          )}
          <Text style={styles.privacy}>{t('signIn.privacy')}</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.base },
  above: { flex: 1, alignItems: 'center', paddingTop: theme.space.xl },
  card: {
    gap: theme.space.sm,
    margin: theme.space.xs,
    padding: theme.space.xl,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  title: {
    ...theme.type.displayTitle,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  body: {
    ...theme.type.bodyM,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
  providers: { gap: theme.space.xs, paddingTop: theme.space.xs },
  error: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.color.glass.fillStrong,
  },
  or: { ...theme.type.dataS, color: theme.color.text.secondary },
  privacy: {
    ...theme.type.dataS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
});
