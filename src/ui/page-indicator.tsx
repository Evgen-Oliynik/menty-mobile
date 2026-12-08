import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { theme } from '../theme/tokens';

type PageIndicatorProps = { page: number; total: number };

/** `page` counts from 0. */
export function PageIndicator({ page, total }: PageIndicatorProps) {
  const { t } = useTranslation();

  return (
    <View
      accessible
      accessibilityLabel={t('intro.page', { page: page + 1, total })}
      style={styles.pill}
    >
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          style={[styles.dot, index === page && styles.current]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignSelf: 'center',
    gap: theme.space.xs - 1,
    paddingHorizontal: theme.space.sm - 1,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
  },
  dot: {
    width: theme.space.xs,
    height: theme.space.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.glass.fillStrong,
  },
  current: { width: 20, backgroundColor: theme.color.action.primary },
});
