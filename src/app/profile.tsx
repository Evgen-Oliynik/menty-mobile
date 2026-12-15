import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  useLibraryControllerList,
  useSourcesControllerList,
} from '../api/generated/endpoints';
import { SignInSheet } from '../auth/sign-in-sheet';
import { nameOf, useMe } from '../auth/use-me';
import { Avatar } from '../shell/avatar';
import { formatMonthYear } from '../shell/feed-date';
import { ScreenHeader } from '../shell/screen-header';
import { theme } from '../theme/tokens';
import { ChevronRightIcon } from '../ui/icons';
import { Screen } from '../ui/screen';

function Row({
  label,
  value,
  onPress,
}: {
  label: string;
  value?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      style={styles.row}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      {value && <Text style={styles.rowValue}>{value}</Text>}
      <ChevronRightIcon color={theme.color.icon.primary} size={18} />
    </Pressable>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data } = useSourcesControllerList();
  const library = useLibraryControllerList().data?.items.length;
  const on = data?.sources.filter((source) => source.enabled).length;
  const me = useMe().data;
  const isAnonymous = me?.isAnonymous;
  const name = nameOf(me);
  const [signingIn, setSigningIn] = useState(false);
  const close = () => setSigningIn(false);

  return (
    <Screen>
      <ScreenHeader title={t('profile.title')} />
      <View style={styles.who}>
        <Avatar size={64} />
        {me && !isAnonymous && (
          <View style={styles.lines}>
            {name && <Text style={styles.name}>{name}</Text>}
            <Text style={styles.since}>
              {t('profile.memberSince', {
                date: formatMonthYear(me.createdAt),
              })}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.card}>
        {isAnonymous && (
          <Row label={t('profile.signIn')} onPress={() => setSigningIn(true)} />
        )}
        <Row
          label={t('profile.library')}
          value={
            library === undefined
              ? undefined
              : t('profile.librarySaved', { count: library })
          }
          onPress={() => router.push('/library')}
        />
        <Row
          label={t('profile.sources')}
          value={
            on === undefined ? undefined : t('profile.sourcesOn', { count: on })
          }
          onPress={() => router.push('/sources')}
        />
        <Row
          label={t('profile.settings')}
          onPress={() => router.push('/settings')}
        />
      </View>
      {signingIn && <SignInSheet onDone={close} onDismiss={close} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    paddingVertical: theme.space.md,
  },
  lines: { flex: 1, gap: theme.space['2xs'] },
  name: { ...theme.type.voiceS, color: theme.color.text.primary },
  since: { ...theme.type.bodyS, color: theme.color.text.secondary },
  card: {
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: 56,
  },
  rowLabel: { ...theme.type.bodyM, flex: 1, color: theme.color.text.primary },
  rowValue: { ...theme.type.bodyM, color: theme.color.text.secondary },
});
