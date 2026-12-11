import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FeedCard } from '../api/generated/model';
import { formatTime } from '../player/format-time';
import { usePlayer, usePlayerProgress } from '../player/player';
import { theme } from '../theme/tokens';
import { PauseIcon, PlayIcon } from '../ui/icons';

/** A Listen card's artwork, play button and progress. */
export function ListenPlayer({ card }: { card: FeedCard }) {
  const { t } = useTranslation();
  const { item, status, play, pause } = usePlayer();
  const progress = usePlayerProgress();

  const current = item?.contentItemId === card.contentItemId;
  const active = current && (status === 'playing' || status === 'loading');
  // Until the player knows the item, the card shows what it came with.
  const live = current && status !== 'error' && progress.duration > 0;
  const position = live ? progress.position : card.positionSec;
  const duration = live ? progress.duration : (card.lengthSec ?? 0);
  const time = [
    // Before the first play there is only the length.
    live || position > 0 ? formatTime(position) : null,
    duration > 0 ? formatTime(duration) : null,
  ]
    .filter(Boolean)
    .join(' / ');
  const Icon = active ? PauseIcon : PlayIcon;

  return (
    <View style={styles.player}>
      {card.imageUrl && (
        <Image
          testID="artwork"
          source={{ uri: card.imageUrl }}
          style={styles.artwork}
        />
      )}
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(active ? 'feed.pause' : 'feed.play')}
          onPress={() =>
            active ? pause() : play(card.contentItemId, /* fromFeed */ true)
          }
          style={styles.button}
        >
          <Icon color={theme.color.icon.onBrand} size={22} />
        </Pressable>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t('feed.playbackProgress')}
          accessibilityValue={{
            min: 0,
            max: duration,
            now: Math.min(position, duration),
          }}
          style={styles.track}
        >
          <View
            style={[
              styles.fill,
              {
                width: `${duration > 0 ? Math.min(100, (position / duration) * 100) : 0}%`,
              },
            ]}
          />
        </View>
        <Text style={styles.time}>{time}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  player: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  artwork: { width: 104, height: 104, borderRadius: theme.radius.sm },
  controls: { flex: 1, gap: theme.space.xs },
  button: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.action.primary,
  },
  track: {
    height: 4,
    overflow: 'hidden',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.action.secondary,
  },
  fill: { height: '100%', backgroundColor: theme.color.action.primary },
  time: { ...theme.type.dataS, color: theme.color.text.secondary },
});
