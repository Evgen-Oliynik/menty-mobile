import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { CloseIcon } from '../ui/icons';
import { SegmentedFilter } from '../ui/segmented-filter';
import { feedFilters } from './filters';

/** The card a feed with nothing to scroll says it in. */
export function StateCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** The shape of the feed to come, while it is being built. */
export function FeedBuilding() {
  const { t } = useTranslation();

  return (
    <View style={styles.state}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={styles.title}>
          {t('feed.title')}
        </Text>
        <Text style={styles.status}>{t('feed.building')}</Text>
      </View>
      {/* Nothing to filter yet. */}
      <View pointerEvents="none">
        <SegmentedFilter
          options={feedFilters.map((value) => ({
            value,
            label: t(`feed.filter.${value}`),
          }))}
          value="all"
          onChange={() => {}}
        />
      </View>
      <View style={styles.skeleton}>
        <View style={styles.skeletonCover} />
        <View style={styles.skeletonBody}>
          <View style={[styles.skeletonLine, styles.short]} />
          <View style={styles.skeletonLine} />
          <View style={styles.skeletonLine} />
        </View>
      </View>
    </View>
  );
}

export function FeedError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();

  return (
    <View style={styles.state}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('feed.title')}
      </Text>
      <StateCard>
        <View style={styles.badge}>
          <CloseIcon color={theme.color.gradient.heavy} size={20} />
        </View>
        <View accessible accessibilityRole="alert" style={styles.text}>
          <Text style={styles.heading}>{t('feed.errorTitle')}</Text>
          <Text style={styles.body}>{t('feed.errorBody')}</Text>
        </View>
        <Button label={t('feed.retry')} onPress={onRetry} />
      </StateCard>
    </View>
  );
}

/** A ready feed that holds nothing. */
export function FeedEmpty({ deliveryTime }: { deliveryTime: string }) {
  const { t } = useTranslation();

  return (
    <StateCard style={styles.alone}>
      <Text accessibilityRole="header" style={styles.heading}>
        {t('feed.emptyTitle')}
      </Text>
      <Text style={styles.body}>
        {t('feed.emptyBody', { time: deliveryTime })}
      </Text>
    </StateCard>
  );
}

const styles = StyleSheet.create({
  state: { gap: theme.space.md, marginTop: theme.space.md },
  alone: { marginTop: theme.space.xl },
  card: {
    gap: theme.space.md,
    padding: theme.space.xl,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: theme.space.xs,
  },
  title: { ...theme.type.headingL, color: theme.color.text.primary },
  status: { ...theme.type.labelM, color: theme.color.text.secondary },
  skeleton: {
    overflow: 'hidden',
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  skeletonCover: {
    aspectRatio: 16 / 9,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  skeletonBody: { gap: theme.space.sm, padding: theme.space.md },
  skeletonLine: {
    height: theme.space.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  short: { width: '35%' },
  badge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  text: { gap: theme.space.md },
  heading: { ...theme.type.voiceS, color: theme.color.text.primary },
  body: { ...theme.type.bodyM, color: theme.color.text.secondary },
});
