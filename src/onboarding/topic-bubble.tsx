import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SvgUri } from 'react-native-svg';

import { theme } from '../theme/tokens';

type TopicBubbleProps = {
  name: string;
  /** Only a parent topic has one. */
  iconUrl?: string | null;
  size: number;
  x: number;
  y: number;
  selected: boolean;
  onPress: () => void;
};

export function TopicBubble({
  name,
  iconUrl,
  size,
  x,
  y,
  selected,
  onPress,
}: TopicBubbleProps) {
  const [iconFailed, setIconFailed] = useState(false);
  const color = selected ? theme.color.text.onBrand : theme.color.text.primary;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={[
        styles.bubble,
        { width: size, height: size, left: x, top: y },
        selected && styles.selected,
      ]}
    >
      {iconUrl && !iconFailed && (
        <SvgUri
          uri={iconUrl}
          width={24}
          height={24}
          color={color}
          fill="currentColor"
          onError={() => setIconFailed(true)}
        />
      )}
      <Text numberOfLines={1} style={[styles.name, { color }]}>
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['2xs'],
    padding: theme.space['2xs'],
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  selected: { backgroundColor: theme.color.bg.brand },
  name: { ...theme.type.labelM, textAlign: 'center' },
});
