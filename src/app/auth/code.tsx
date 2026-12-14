import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, TextInput } from 'react-native';

import {
  authControllerSignInWithEmail,
  authControllerStartEmailSignIn,
} from '../../api/generated/endpoints';
import { ApiError } from '../../api/http';
import { completeSignIn } from '../../auth/complete-sign-in';
import { EmailLayout, emailStyles } from '../../auth/email-layout';
import { finishEmailSignIn } from '../../auth/email-return';
import { theme } from '../../theme/tokens';
import { Button } from '../../ui/button';

const CODE_LENGTH = 6;
const RESEND_AFTER_SEC = 60;

/** Seconds left of a wait, counting down, and the way to start another. */
function useCountdown(seconds: number) {
  const [now, setNow] = useState(() => Date.now());
  // A deadline rather than a counter: it stays right after the app was away.
  const [until, setUntil] = useState(() => now + seconds * 1000);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);

  const restart = (next: number) => {
    setNow(Date.now());
    setUntil(Date.now() + next * 1000);
  };
  return [Math.max(0, Math.ceil((until - now) / 1000)), restart] as const;
}

export default function CodeStep() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { email, wait } = useLocalSearchParams<{
    email: string;
    wait?: string;
  }>();
  const [left, restart] = useCountdown(Number(wait ?? RESEND_AFTER_SEC));
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problem = (e: unknown, fallback: string) => {
    if (!(e instanceof ApiError)) return fallback;
    if (e.code === 'code_expired') return t('signIn.codeStep.expired');
    if (e.code === 'too_many_codes') return t('signIn.codeStep.tooMany');
    if (e.code !== 'invalid_code') return fallback;
    const { triesLeft } = e.details as { triesLeft: number };
    // The last wrong try burns the code.
    return triesLeft > 0
      ? t('signIn.codeStep.invalid', { count: triesLeft })
      : t('signIn.codeStep.expired');
  };

  const verify = async (digits: string) => {
    setVerifying(true);
    setError(null);
    try {
      const response = await authControllerSignInWithEmail({
        email,
        code: digits,
      });
      await completeSignIn(response, queryClient, finishEmailSignIn);
    } catch (e) {
      setError(problem(e, t('signIn.error')));
      setCode('');
      setVerifying(false);
    }
  };

  const change = (text: string) => {
    if (verifying) return;
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) void verify(digits);
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    try {
      await authControllerStartEmailSignIn({ email });
      setCode('');
      restart(RESEND_AFTER_SEC);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'resend_too_soon') {
        const { retryAfterSec } = e.details as { retryAfterSec: number };
        restart(retryAfterSec);
      } else {
        setError(problem(e, t('signIn.emailStep.error')));
      }
    }
    setResending(false);
  };

  return (
    <EmailLayout
      title={t('signIn.codeStep.title')}
      subtitle={t('signIn.codeStep.body', { email })}
      footer={
        <Button
          variant="secondary"
          label={
            left > 0
              ? t('signIn.codeStep.resendIn', { seconds: left })
              : t('signIn.codeStep.resend')
          }
          busy={resending}
          disabled={left > 0 || verifying}
          onPress={() => void resend()}
        />
      }
    >
      <TextInput
        accessibilityLabel={t('signIn.codeStep.field')}
        autoComplete="one-time-code"
        autoFocus
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        value={code}
        onChangeText={change}
        selectionColor={theme.color.action.primary}
        style={emailStyles.field}
      />
      {verifying && <ActivityIndicator color={theme.color.action.primary} />}
      {error && (
        <Text accessibilityRole="alert" style={emailStyles.error}>
          {error}
        </Text>
      )}
    </EmailLayout>
  );
}
