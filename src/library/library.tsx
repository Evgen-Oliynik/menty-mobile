import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useLibraryControllerList } from '../api/generated/endpoints';
import type { LibraryItem } from '../api/generated/model';
import { usePlayer } from '../player/player';
import { ScreenHeader } from '../shell/screen-header';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { BookmarkIcon, SearchIcon } from '../ui/icons';
import { Screen } from '../ui/screen';
import { Snackbar } from '../ui/snackbar';
import { useUnsave } from './use-unsave';

type Snack = {
  key: number;
  message: string;
  action?: { label: string; onPress: () => void };
};

const matches = (item: LibraryItem, query: string) =>
  [item.title, item.source.name, item.author?.name].some((text) =>
    text?.toLowerCase().includes(query),
  );

export function Library() {
  const { t } = useTranslation();
  const router = useRouter();
  const { play } = usePlayer();
  const { data, isError, isFetching, refetch } = useLibraryControllerList();
  const [query, setQuery] = useState('');
  const [snack, setSnack] = useState<Snack>();
  const [snackKey, setSnackKey] = useState(0);
  const show = (message: string, action?: Snack['action']) => {
    setSnackKey(snackKey + 1);
    setSnack({ key: snackKey + 1, message, action });
  };
  const { unsave, undo } = useUnsave({
    onError: () => show(t('library.error')),
  });

  const open = (item: LibraryItem) => {
    const params = { contentItemId: item.contentItemId, fromFeed: 'false' };
    if (item.playerKind === 'external') {
      WebBrowser.openBrowserAsync(item.canonicalUrl).catch(() => {});
    } else if (item.playerKind === 'listener') {
      play(item.contentItemId, /* fromFeed */ false);
      router.push({ pathname: '/listener/[contentItemId]', params });
    } else if (item.playerKind === 'viewer') {
      router.push({ pathname: '/viewer/[contentItemId]', params });
    } else {
      router.push({ pathname: '/reader/[contentItemId]', params });
    }
  };

  const remove = (item: LibraryItem) => {
    unsave(item);
    show(t('library.removed'), {
      label: t('library.undo'),
      onPress: () => undo(item),
    });
  };

  const needle = query.trim().toLowerCase();
  const items = data?.items.filter((item) => matches(item, needle)) ?? [];

  return (
    <Screen>
      <ScreenHeader title={t('library.title')} />
      <View style={styles.search}>
        <SearchIcon color={theme.color.icon.secondary} size={18} />
        <TextInput
          accessibilityLabel={t('library.search')}
          placeholder={t('library.search')}
          placeholderTextColor={theme.color.text.secondary}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          style={styles.input}
        />
      </View>
      {data ? (
        <FlatList
          data={items}
          keyExtractor={(item) => item.contentItemId}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.empty}>
              {data.items.length === 0 ? t('library.empty') : t('library.none')}
            </Text>
          }
          renderItem={({ item }) => (
            <Row item={item} onOpen={() => open(item)} onUnsave={remove} />
          )}
        />
      ) : (
        <View style={styles.waiting}>
          {isError && !isFetching ? (
            <>
              <Text accessibilityRole="alert" style={styles.empty}>
                {t('library.loadError')}
              </Text>
              <Button
                variant="secondary"
                label={t('library.retry')}
                onPress={() => void refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={theme.color.action.primary} />
          )}
        </View>
      )}
      {snack && (
        <Snackbar
          key={snack.key}
          message={snack.message}
          action={snack.action}
          onDismiss={() => setSnack((now) => (now === snack ? undefined : now))}
        />
      )}
    </Screen>
  );
}

function Row({
  item,
  onOpen,
  onUnsave,
}: {
  item: LibraryItem;
  onOpen: () => void;
  onUnsave: (item: LibraryItem) => void;
}) {
  const { t } = useTranslation();
  const meta = [
    item.source.name,
    t(`feed.filter.${item.format}`),
    item.lengthSec
      ? t('feed.minutes', {
          count: Math.max(1, Math.round(item.lengthSec / 60)),
        })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.title}
        onPress={onOpen}
        style={styles.open}
      >
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={styles.art} />
        ) : (
          <View testID="tile" style={[styles.art, styles.tile]} />
        )}
        <View style={styles.text}>
          <Text numberOfLines={2} style={styles.title}>
            {item.title}
          </Text>
          <Text numberOfLines={1} style={styles.meta}>
            {meta}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('library.unsave')}
        accessibilityState={{ selected: true }}
        hitSlop={theme.space.xs}
        onPress={() => onUnsave(item)}
        style={styles.bookmark}
      >
        <BookmarkIcon color={theme.color.icon.primary} filled size={20} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingHorizontal: theme.space.md,
    marginVertical: theme.space.sm,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  input: {
    ...theme.type.bodyM,
    flex: 1,
    minHeight: 44,
    color: theme.color.text.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: theme.space.xs,
  },
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
  },
  art: { width: 64, height: 64, borderRadius: theme.radius.sm },
  tile: { backgroundColor: theme.color.bg.brand },
  text: { flex: 1, gap: theme.space['2xs'] },
  title: { ...theme.type.bodyM, color: theme.color.text.primary },
  meta: { ...theme.type.labelS, color: theme.color.text.secondary },
  bookmark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    ...theme.type.bodyS,
    color: theme.color.text.secondary,
    paddingVertical: theme.space.md,
  },
  waiting: { flex: 1, justifyContent: 'center', gap: theme.space.md },
});
