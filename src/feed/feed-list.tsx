import { FlashList } from '@shopify/flash-list';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { FeedCard as Card } from '../api/generated/model';
import { theme } from '../theme/tokens';
import { SegmentedFilter } from '../ui/segmented-filter';
import { FeedCard } from './feed-card';

const filters = ['all', 'read', 'watch', 'listen'] as const;

type FeedListProps = {
  /** Scrolls away with the list. */
  header: ReactNode;
  items: Card[];
};

/** A ready feed: the title, the format filter and the cards. */
export function FeedList({ header, items }: FeedListProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<(typeof filters)[number]>('all');
  const shown = items.filter(
    (card) =>
      card.state !== 'hidden' && (filter === 'all' || card.format === filter),
  );

  return (
    <FlashList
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
          <Text accessibilityRole="header" style={styles.title}>
            {t('feed.title')}
          </Text>
          <SegmentedFilter
            options={filters.map((value) => ({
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
      contentContainerStyle={styles.content}
    />
  );
}

const Separator = () => <View style={styles.separator} />;

const styles = StyleSheet.create({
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
