import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FeedCard as Card } from '../api/generated/model';
import { usePlayer } from '../player/player';
import { theme } from '../theme/tokens';
import {
  BookIcon,
  BookmarkIcon,
  CheckIcon,
  EyeOffIcon,
  HeadphonesIcon,
  MoreIcon,
  PlayIcon,
} from '../ui/icons';
import { SourceChip } from '../ui/source-chip';
import { ListenPlayer } from './listen-player';

const formatIcons = {
  read: BookIcon,
  watch: PlayIcon,
  listen: HeadphonesIcon,
};

type FeedCardProps = {
  card: Card;
  onDone: () => void;
  onSave: () => void;
  onHide: () => void;
  /** `pageY` is where the press was, for the menu to open there. */
  onMore: (pageY: number) => void;
};

export function FeedCard({
  card,
  onDone,
  onSave,
  onHide,
  onMore,
}: FeedCardProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { play } = usePlayer();

  const open = () => {
    if (card.format === 'listen') {
      play(card.contentItemId, /* fromFeed */ true);
      router.push({
        pathname: '/listener/[contentItemId]',
        params: { contentItemId: card.contentItemId },
      });
      return;
    }
    if (card.format === 'read') {
      router.push({
        pathname: '/reader/[contentItemId]',
        params: { contentItemId: card.contentItemId },
      });
      return;
    }
    // It rejects when a browser is already open: there is nothing to do then.
    WebBrowser.openBrowserAsync(card.canonicalUrl).catch(() => {});
  };

  const done = card.state === 'done';
  const dimmed = done && styles.dimmed;
  const doneColor = done ? theme.color.icon.onBrand : theme.color.icon.primary;
  const FormatIcon = formatIcons[card.format];
  const meta = [
    t(`feed.filter.${card.format}`),
    card.lengthSec
      ? t('feed.minutes', {
          count: Math.max(1, Math.round(card.lengthSec / 60)),
        })
      : null,
    card.author?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  const topRow = (
    <>
      <SourceChip name={card.source.name} iconUrl={card.source.iconUrl} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('feed.more')}
        onPress={(event) => onMore(event?.nativeEvent?.pageY ?? 0)}
        hitSlop={theme.space.xs}
        style={styles.more}
      >
        <MoreIcon color={theme.color.icon.primary} size={18} />
      </Pressable>
    </>
  );
  const playButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('feed.play')}
      onPress={open}
      style={styles.play}
    >
      <PlayIcon color={theme.color.icon.onBrand} size={22} />
    </Pressable>
  );
  // Listen has a square artwork beside its player; the others a 16:9 cover.
  const cover = card.format !== 'listen' && card.imageUrl;

  return (
    // Not one accessible element: the buttons inside stay reachable.
    <Pressable accessible={false} onPress={open} style={styles.card}>
      {cover ? (
        <View>
          <Image
            testID="cover"
            source={{ uri: cover }}
            style={[styles.cover, dimmed]}
          />
          <View style={styles.overlay}>{topRow}</View>
          {card.format === 'watch' && (
            <View pointerEvents="box-none" style={styles.center}>
              {playButton}
            </View>
          )}
        </View>
      ) : (
        <View style={styles.topRow}>{topRow}</View>
      )}

      <View style={styles.body}>
        <View testID="card-content" style={[styles.content, dimmed]}>
          {card.format === 'listen' && <ListenPlayer card={card} />}
          {card.format === 'watch' && !cover && (
            <View style={styles.player}>{playButton}</View>
          )}
          <View style={styles.meta}>
            <FormatIcon color={theme.color.icon.secondary} size={14} />
            <Text numberOfLines={1} style={styles.metaText}>
              {meta}
            </Text>
          </View>
          <Text accessibilityRole="link" onPress={open} style={styles.title}>
            {card.title}
          </Text>
          <View style={styles.why}>
            <Text style={styles.whyLabel}>{t('feed.whyThis')}</Text>
            <Text style={styles.reason}>{card.reason}</Text>
          </View>
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('feed.done')}
            accessibilityState={{ selected: done }}
            onPress={onDone}
            style={[styles.action, styles.done, done && styles.doneFilled]}
          >
            <CheckIcon color={doneColor} size={18} />
            <Text style={[styles.doneLabel, { color: doneColor }]}>
              {t('feed.done')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(card.saved ? 'feed.saved' : 'feed.save')}
            accessibilityState={{ selected: card.saved }}
            onPress={onSave}
            style={styles.action}
          >
            <BookmarkIcon
              color={theme.color.icon.primary}
              filled={card.saved}
              size={18}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('feed.notForMe')}
            onPress={onHide}
            style={styles.action}
          >
            <EyeOffIcon color={theme.color.icon.primary} size={18} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  cover: { width: '100%', aspectRatio: 16 / 9 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.sm,
    padding: theme.space.sm,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.sm,
    padding: theme.space.sm,
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.scrim,
  },
  body: { gap: theme.space.sm, padding: theme.space.md },
  content: { gap: theme.space.sm },
  dimmed: { opacity: 0.5 },
  player: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  play: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.action.primary,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: theme.space.xs },
  metaText: {
    ...theme.type.labelS,
    flexShrink: 1,
    color: theme.color.text.secondary,
  },
  title: { ...theme.type.headingM, color: theme.color.text.primary },
  why: { gap: theme.space['2xs'] },
  whyLabel: { ...theme.type.labelXS, color: theme.color.text.secondary },
  reason: { ...theme.type.bodyS, color: theme.color.text.secondary },
  actions: { flexDirection: 'row', gap: theme.space.xs },
  action: {
    minWidth: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.action.secondary,
  },
  done: { flex: 1, flexDirection: 'row', gap: theme.space.xs },
  doneFilled: { backgroundColor: theme.color.action.primary },
  doneLabel: theme.type.labelM,
});
