import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  authControllerRevokeSession,
  getAuthControllerSessionsQueryKey,
  useAuthControllerSessions,
} from '../api/generated/endpoints';
import type { AuthSessionResponse } from '../api/generated/model';
import { formatPublishedDate, localDay } from '../shell/feed-date';
import { ScreenHeader } from '../shell/screen-header';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { ConfirmSheet } from '../ui/confirm-sheet';
import { Screen } from '../ui/screen';

const DAY_MS = 24 * 60 * 60 * 1000;

export default function Devices() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data, isError, isFetching, refetch } = useAuthControllerSessions();
  const [asking, setAsking] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [now] = useState(Date.now);

  const activity = (lastUsedAt: string) => {
    const day = localDay(new Date(lastUsedAt).getTime());
    if (day === localDay(now)) return t('devices.today');
    if (day === localDay(now - DAY_MS)) return t('devices.yesterday');
    return t('devices.active', { date: formatPublishedDate(lastUsedAt) });
  };

  const name = (session: AuthSessionResponse) =>
    session.platform === 'ios'
      ? t('devices.iphone')
      : session.platform === 'android'
        ? t('devices.android')
        : t('devices.unknown');

  const details = (session: AuthSessionResponse) => {
    const parts: string[] = [];
    if (session.osVersion && session.platform) {
      parts.push(
        t('devices.os', {
          platform: session.platform === 'ios' ? 'iOS' : 'Android',
          version: session.osVersion,
        }),
      );
    }
    if (session.appVersion) {
      parts.push(t('devices.app', { version: session.appVersion }));
    }
    return parts.join(' · ');
  };

  const signOutDevice = async () => {
    if (!asking) return;
    setBusy(true);
    try {
      await authControllerRevokeSession(asking);
    } catch {
      setBusy(false);
      setAsking(undefined);
      setFailed(true);
      return;
    }
    // Drop the row from the cache: /auth/* has a small request budget.
    queryClient.setQueryData<AuthSessionResponse[]>(
      getAuthControllerSessionsQueryKey(),
      (old) => old?.filter((s) => s.id !== asking),
    );
    setBusy(false);
    setAsking(undefined);
    setFailed(false);
  };

  return (
    <Screen>
      <ScreenHeader title={t('devices.title')} />
      {data ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            {data.map((session) => (
              <View key={session.id} style={styles.row}>
                <View style={styles.text}>
                  <Text style={styles.name}>{name(session)}</Text>
                  {details(session) !== '' && (
                    <Text style={styles.meta}>{details(session)}</Text>
                  )}
                  <Text style={styles.meta}>
                    {activity(session.lastUsedAt)}
                  </Text>
                </View>
                {session.current ? (
                  <Text style={styles.meta}>{t('devices.thisDevice')}</Text>
                ) : (
                  <Button
                    variant="secondary"
                    label={t('devices.signOut')}
                    onPress={() => {
                      setFailed(false);
                      setAsking(session.id);
                    }}
                  />
                )}
              </View>
            ))}
          </View>
          {failed && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t('devices.error')}
            </Text>
          )}
        </ScrollView>
      ) : (
        <View style={styles.waiting}>
          {isError && !isFetching ? (
            <>
              <Text accessibilityRole="alert" style={styles.meta}>
                {t('devices.loadError')}
              </Text>
              <Button
                variant="secondary"
                label={t('devices.retry')}
                onPress={() => void refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={theme.color.action.primary} />
          )}
        </View>
      )}
      {asking && (
        <ConfirmSheet
          title={t('devices.confirmTitle')}
          confirmLabel={t('devices.signOut')}
          cancelLabel={t('devices.cancel')}
          closeLabel={t('devices.close')}
          busy={busy}
          onConfirm={() => void signOutDevice()}
          onCancel={() => setAsking(undefined)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: 72,
    paddingVertical: theme.space.sm,
  },
  text: { flex: 1, gap: theme.space['2xs'] },
  name: { ...theme.type.bodyM, color: theme.color.text.primary },
  meta: { ...theme.type.bodyS, color: theme.color.text.secondary },
  error: {
    ...theme.type.bodyS,
    color: theme.color.text.secondary,
    paddingVertical: theme.space.sm,
  },
  waiting: { flex: 1, justifyContent: 'center', gap: theme.space.md },
});
