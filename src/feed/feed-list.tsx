import { FlashList } from '@shopify/flash-list';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { FeedCard as Card } from '../api/generated/model';
import { theme } from '../theme/tokens';
import { SegmentedFilter } from '../ui/segmented-filter';
import { FeedCard } from './feed-card';
import { FeedEnd } from './feed-end';
import { type FeedFilter, feedFilters } from './filters';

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

  const list = (
    <FlashList
      testID="feed-list"
      onScroll={({ nativeEvent }) =>
        setCollapsed(nativeEvent.contentOffset.y >= titleBottom.current)
      }
      scrollEventThrottle={16}
      data={shown}
      keyExtractor={(card) => card.contentItemId}
      getItemType={(card) => card.format}
      renderItem={({ item }) => <FeedCard card={item} />}
      // A chat's behaviour: here it would jump on a change of filter.
      maintainVisibleContentPosition={{ disabled: true }}
      showsVerticalScrollIndicator={false}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={
        <View style={styles.header}>
          {header}
          <Text
            accessibilityRole="header"
            onLayout={({ nativeEvent: { layout } }) => {
              titleBottom.current = layout.y + layout.height;
            }}
            style={styles.title}
          >
            {t('feed.title')}
          </Text>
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
    <View style={styles.container}>
      {list}
      {collapsed && <View style={styles.pinned}>{collapsedHeader}</View>}
    </View>
  );
}

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
  container: { flex: 1 },
  pinned: { position: 'absolute', top: theme.space.xs, left: 0, right: 0 },
  content: { paddingBottom: theme.space.xl },
  header: { gap: theme.space.md, marginBottom: theme.space.md },
  title: { ...theme.type.headingL, color: theme.color.text.primary },
  separator: { height: theme.space.md },
  empty: {
    ...theme.type.bodyM,
    color: theme.color.text.secondary,
    textAlign: 'center',
    paddingVertical: theme.space.xl,
  },
});
