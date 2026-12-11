import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { CloseIcon, PauseIcon, PlayIcon } from '../ui/icons';
import { usePlayer } from './player';

/** The loaded item, below the tab bar. Nothing without one. */
export function MiniPlayer({ bottom }: { bottom: number }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { item, status, play, pause, stop } = usePlayer();
  if (!item) return null;

  const { contentItemId, fromFeed, content } = item;
  const active = status === 'playing' || status === 'loading';
  const Icon = active ? PauseIcon : PlayIcon;

  return (
    <View
      testID="mini-player"
      style={[
        styles.strip,
        { paddingBottom: Math.max(bottom, theme.space.sm) },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[
          t('player.open'),
          content?.source.name,
          content?.title,
        ]
          .filter(Boolean)
          .join(', ')}
        onPress={() =>
          router.push({
            pathname: '/listener/[contentItemId]',
            params: { contentItemId },
          })
        }
        style={styles.open}
      >
        {content?.imageUrl ? (
          <Image source={{ uri: content.imageUrl }} style={styles.artwork} />
        ) : (
          <View style={styles.artwork} />
        )}
        <View style={styles.text}>
          <Text numberOfLines={1} style={styles.source}>
            {content?.source.name}
          </Text>
          <Text numberOfLines={1} style={styles.title}>
            {content?.title}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(active ? 'feed.pause' : 'feed.play')}
        onPress={() => (active ? pause() : play(contentItemId, fromFeed))}
        style={styles.play}
      >
        <Icon color={theme.color.icon.active} size={20} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('player.stop')}
        hitSlop={theme.space.xs}
        onPress={stop}
        style={styles.close}
      >
        <CloseIcon color={theme.color.icon.onBrand} size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingHorizontal: theme.space.md,
    paddingTop: theme.space.sm,
  },
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
  },
  artwork: { width: 48, height: 48, borderRadius: theme.radius.sm },
  text: { flex: 1 },
  source: { ...theme.type.labelS, color: theme.color.text.onBrand },
  title: { ...theme.type.bodyMStrong, color: theme.color.text.onBrand },
  play: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.base,
  },
  close: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
