import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  useLibraryControllerList,
  useSourcesControllerList,
} from '../api/generated/endpoints';
import { Avatar } from '../shell/avatar';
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

  return (
    <Screen>
      <ScreenHeader title={t('profile.title')} />
      <View style={styles.avatar}>
        <Avatar size={96} />
      </View>
      <View style={styles.card}>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'flex-start', paddingVertical: theme.space.md },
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
