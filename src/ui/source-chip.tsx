import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgUri } from 'react-native-svg';

import { theme } from '../theme/tokens';
import { ArrowUpRightIcon } from './icons';

type SourceChipProps = { name: string; iconUrl: string | null };

/** Where a post comes from: the source's icon and name. */
export function SourceChip({ name, iconUrl }: SourceChipProps) {
  // By URL, not a flag: a recycled list cell shows another source.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <View style={styles.chip}>
      {iconUrl && iconUrl !== failedUrl && (
        <SvgUri
          key={iconUrl}
          uri={iconUrl}
          width={16}
          height={16}
          onError={() => setFailedUrl(iconUrl)}
        />
      )}
      <Text numberOfLines={1} style={styles.name}>
        {name}
      </Text>
      <ArrowUpRightIcon color={theme.color.icon.secondary} size={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    flexShrink: 1,
    alignItems: 'center',
    gap: theme.space.xs,
    paddingHorizontal: theme.space.sm,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.scrim,
  },
  name: {
    ...theme.type.labelM,
    flexShrink: 1,
    color: theme.color.text.primary,
  },
});
