import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutAnimation, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { feedControllerOpenOriginal } from '../api/generated/endpoints';

import type { FeedCard as Card } from '../api/generated/model';
import { usePlayer } from '../player/player';
import { theme } from '../theme/tokens';
import { SegmentedFilter } from '../ui/segmented-filter';
import { Snackbar } from '../ui/snackbar';
import { useCardActions } from './card-actions';
import { CardDetails } from './card-details';
import { CardMenu, MENU_HEIGHT } from './card-menu';
import { FeedCard } from './feed-card';
import { FeedEnd } from './feed-end';
import { MinutesLeft } from './feed-header';
import { type FeedFilter, feedFilters } from './filters';
import { useSeenQueue } from './seen-queue';

// An impression: at least half of a card, for a second.
const viewabilityConfig = {
  itemVisiblePercentThreshold: 50,
  minimumViewTime: 1000,
};

type Snack = {
  /** Tells one message from the next, to restart its time. */
  key: number;
  message: string;
  action?: { label: string; onPress: () => void };
};

type FeedListProps = {
  /** Scrolls away with the list. */
  header: ReactNode;
  /** Pinned on top once the title has scrolled away. */
  collapsedHeader: ReactNode;
  items: Card[];
  nextDeliversAt: string;
};

/** A ready feed: the title, the format filter, the cards and the end. */
export function FeedList({
  header,
  collapsedHeader,
  items,
  nextDeliversAt,
}: FeedListProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [collapsed, setCollapsed] = useState(false);
  // The scroll offset at which the title is gone, known once it is laid out.
  const titleBottom = useRef(Infinity);
  const shown = items.filter(
    (card) =>
      card.state !== 'hidden' && (filter === 'all' || card.format === filter),
  );

  const listRef = useRef<FlashListRef<Card>>(null);
  const seen = useSeenQueue();
  // Nobody sees the cards while another tab or screen is in front.
  const focused = useIsFocused();
  // The list reports only a change of positions: another card in the same one,
  // or the same card after a return to the screen, would never be seen.
  const shownIds = shown.map((card) => card.contentItemId).join();
  useEffect(() => {
    listRef.current?.recomputeViewableItems();
  }, [shownIds, focused]);

  const [snack, setSnack] = useState<Snack>();
  const snackKey = useRef(0);
  const showSnack = (message: string, action?: Snack['action']) =>
    setSnack({ key: ++snackKey.current, message, action });
  const act = useCardActions({
    onListChange: () => {
      listRef.current?.prepareForLayoutAnimationRender();
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    },
    onError: () => showSnack(t('feed.actionError')),
  });

  const hide = (card: Card) => {
    showSnack(t('feed.hidden'), {
      label: t('feed.undo'),
      onPress: () => act(card, 'hidden', false),
    });
    act(card, 'hidden', true);
  };
  const toggleSaved = (card: Card) => act(card, 'saved', !card.saved);
  const openOriginal = (card: Card) => {
    // It rejects when a browser is already open: there is nothing to do then.
    WebBrowser.openBrowserAsync(card.canonicalUrl).catch(() => {});
    // Not awaited above, as it settles only when the browser is closed. Only a
    // log: nothing to undo or to tell if it fails.
    feedControllerOpenOriginal(card.contentItemId).catch(() => {});
  };

  const { item: playerItem, status: playerStatus } = usePlayer();
  // Playing a card is seeing it; a card that cannot play offers its original.
  const onPlayback = useEffectEvent(() => {
    const card = items.find(
      (it) => it.contentItemId === playerItem?.contentItemId,
    );
    if (!card) return;
    if (playerStatus === 'playing') seen([card]);
    if (playerStatus === 'error') {
      showSnack(t('feed.playError'), {
        label: t('feed.menu.openOriginal'),
        onPress: () => openOriginal(card),
      });
    }
  });
  useEffect(() => {
    onPlayback();
  }, [playerItem?.contentItemId, playerStatus]);

  const insets = useSafeAreaInsets();
  const height = useRef(Infinity);
  const [menu, setMenu] = useState<{ id: string; top: number }>();
  const closeMenu = () => setMenu(undefined);
  const [detailsId, setDetailsId] = useState<string>();
  const find = (id?: string) => shown.find((card) => card.contentItemId === id);
  const menuCard = find(menu?.id);
  const detailsCard = find(detailsId);

  const list = (
    <FlashList
      ref={listRef}
      viewabilityConfig={viewabilityConfig}
      onViewableItemsChanged={({ viewableItems }) => {
        if (focused) seen(viewableItems.map(({ item }) => item));
      }}
      testID="feed-list"
      onScroll={({ nativeEvent }) =>
        setCollapsed(nativeEvent.contentOffset.y >= titleBottom.current)
      }
      scrollEventThrottle={16}
      data={shown}
      keyExtractor={(card) => card.contentItemId}
      getItemType={(card) => card.format}
      renderItem={({ item }) => (
        <FeedCard
          card={item}
          onDone={() => act(item, 'done', item.state !== 'done')}
          onSave={() => toggleSaved(item)}
          onHide={() => hide(item)}
          onMore={(pageY) =>
            setMenu({
              id: item.contentItemId,
              // Below the button, but never off the bottom. The screen starts
              // below the status bar.
              top: Math.max(
                0,
                Math.min(
                  pageY - insets.top + theme.space.md,
                  height.current - MENU_HEIGHT,
                ),
              ),
            })
          }
        />
      )}
      // A chat's behaviour: here it would jump on a change of filter.
      maintainVisibleContentPosition={{ disabled: true }}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          <View
            onLayout={({ nativeEvent: { layout } }) => {
              titleBottom.current = layout.y + layout.height;
            }}
            style={styles.titleRow}
          >
            <Text accessibilityRole="header" style={styles.title}>
              {t('feed.title')}
            </Text>
            <MinutesLeft />
          </View>
          <SegmentedFilter
            options={feedFilters.map((value) => ({
              value,
              label: t(`feed.filter.${value}`),
            }))}
            value={filter}
            onChange={setFilter}
          />
        </View>
      }
      ListEmptyComponent={
        filter === 'all' ? null : (
          <Text style={styles.empty}>{t(`feed.empty.${filter}`)}</Text>
        )
      }
      // A filter with nothing in it has no last card to end after.
      ListFooterComponent={
        shown.length > 0 || filter === 'all' ? (
          <FeedEnd nextDeliversAt={nextDeliversAt} />
        ) : null
      }
      contentContainerStyle={styles.content}
    />
  );

  return (
    <View
      onLayout={({ nativeEvent }) => {
        height.current = nativeEvent.layout.height;
      }}
      style={styles.container}
    >
      {list}
      {collapsed && <View style={styles.pinned}>{collapsedHeader}</View>}
      {snack && (
        <Snackbar
          key={snack.key}
          message={snack.message}
          action={snack.action}
          onDismiss={() => setSnack(undefined)}
        />
      )}
      {menu && menuCard && (
        <CardMenu
          card={menuCard}
          top={menu.top}
          onDetails={() => setDetailsId(menu.id)}
          onOpenOriginal={() => openOriginal(menuCard)}
          onSave={() => toggleSaved(menuCard)}
          onHide={() => hide(menuCard)}
          onClose={closeMenu}
        />
      )}
      {detailsCard && (
        <CardDetails
          card={detailsCard}
          onClose={() => setDetailsId(undefined)}
        />
      )}
    </View>
  );
}

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  container: { flex: 1 },
  pinned: { position: 'absolute', top: theme.space.xs, left: 0, right: 0 },
  content: { paddingBottom: theme.space.xl },
  header: { gap: theme.space.md, marginBottom: theme.space.md },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.space.sm,
  },
  title: { ...theme.type.headingL, color: theme.color.text.primary },
  separator: { height: theme.space.md },
  empty: {
    ...theme.type.bodyM,
    color: theme.color.text.secondary,
    textAlign: 'center',
    paddingVertical: theme.space.xl,
  },
});
