import { usePreventRemove, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TextInput } from 'react-native';

import { authControllerStartEmailSignIn } from '../../api/generated/endpoints';
import { ApiError } from '../../api/http';
import { EmailLayout, emailStyles } from '../../auth/email-layout';
import { theme } from '../../theme/tokens';
import { Button } from '../../ui/button';

/** Something, `@`, a domain with a dot. The server has the last word. */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EmailStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const email = text.trim();
  const valid = LOOKS_LIKE_EMAIL.test(email);
  // Swipe-back and hardware Back too: no leaving while the code is on its way.
  usePreventRemove(sending);

  const send = async () => {
    if (!valid || sending) return;
    setSending(true);
    setError(null);
    try {
      await authControllerStartEmailSignIn({ email });
      router.push({ pathname: '/auth/code', params: { email } });
    } catch (e) {
      const code = e instanceof ApiError ? e.code : null;
      // A code went out a moment ago: it is still the one to type.
      if (e instanceof ApiError && code === 'resend_too_soon') {
        const { retryAfterSec } = e.details as { retryAfterSec: number };
        router.push({
          pathname: '/auth/code',
          params: { email, wait: retryAfterSec },
        });
      } else {
        setError(
          code === 'too_many_codes'
            ? t('signIn.codeStep.tooMany')
            : t('signIn.emailStep.error'),
        );
      }
    }
    setSending(false);
  };

  return (
    <EmailLayout
      title={t('signIn.emailStep.title')}
      backDisabled={sending}
      footer={
        <Button
          label={t('signIn.emailStep.send')}
          busy={sending}
          disabled={!valid}
          onPress={() => void send()}
        />
      }
    >
      <TextInput
        accessibilityLabel={t('signIn.emailStep.field')}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        autoFocus
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={() => void send()}
        value={text}
        onChangeText={setText}
        selectionColor={theme.color.action.primary}
        style={emailStyles.field}
      />
      {error && (
        <Text accessibilityRole="alert" style={emailStyles.error}>
          {error}
        </Text>
      )}
    </EmailLayout>
  );
}
