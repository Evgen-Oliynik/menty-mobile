import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { FeedCard } from '../api/generated/model';
import { formatPublishedDate } from '../shell/feed-date';
import { theme } from '../theme/tokens';
import { BottomSheet } from '../ui/bottom-sheet';

/** Where a card comes from and why it is here. An unknown value has no row. */
export function CardDetails({
  card,
  onClose,
}: {
  card: FeedCard;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const rows = [
    ['feed.details.source', card.source.name],
    ['feed.details.author', card.author?.name],
    [
      'feed.details.published',
      card.publishedAt && formatPublishedDate(card.publishedAt),
    ],
    ['feed.details.topic', card.topic?.name],
    [
      'feed.details.length',
      card.lengthSec &&
        t('feed.minutes', {
          count: Math.max(1, Math.round(card.lengthSec / 60)),
        }),
    ],
    ['feed.whyThis', card.reason],
  ] as const;

  return (
    <BottomSheet closeLabel={t('feed.details.close')} onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        {card.title}
      </Text>
      {rows.map(([label, value]) =>
        value ? (
          <View key={label} style={styles.row}>
            <Text style={styles.label}>{t(label)}</Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ) : null,
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...theme.type.headingM, color: theme.color.text.primary },
  row: { gap: theme.space['2xs'] },
  label: { ...theme.type.labelXS, color: theme.color.text.secondary },
  value: { ...theme.type.bodyM, color: theme.color.text.primary },
});
