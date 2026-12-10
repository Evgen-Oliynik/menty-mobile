import { useEffect, useEffectEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FeedCard } from '../api/generated/model';
import { theme } from '../theme/tokens';
import {
  ArrowUpRightIcon,
  BookmarkIcon,
  EyeOffIcon,
  InfoIcon,
} from '../ui/icons';

const ITEM_HEIGHT = 44;
/** Four items and the line above the last one. */
export const MENU_HEIGHT = 4 * ITEM_HEIGHT + 1;

type CardMenuProps = {
  card: FeedCard;
  /** From the top of the parent, which the menu covers. */
  top: number;
  onDetails: () => void;
  onOpenOriginal: () => void;
  onSave: () => void;
  onHide: () => void;
  onClose: () => void;
};

/**
 * The "⋯" menu of a card. A view, not a `Modal`: iOS drops an in-app browser
 * presented while a modal is closing.
 */
export function CardMenu({
  card,
  top,
  onDetails,
  onOpenOriginal,
  onSave,
  onHide,
  onClose,
}: CardMenuProps) {
  const { t } = useTranslation();

  const back = useEffectEvent(onClose);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        back();
        return true;
      },
    );
    return () => subscription.remove();
  }, []);

  const item = (
    label: string,
    Icon: typeof BookmarkIcon,
    onPress: () => void,
    filled = false,
  ) => (
    <Pressable
      accessibilityRole="menuitem"
      onPress={() => {
        onClose();
        onPress();
      }}
      style={styles.item}
    >
      <Text style={styles.label}>{label}</Text>
      <Icon color={theme.color.icon.primary} filled={filled} size={18} />
    </Pressable>
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('feed.menu.close')}
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <View testID="card-menu" style={[styles.menu, { top }]}>
        {item(t('feed.menu.details'), InfoIcon, onDetails)}
        {item(t('feed.menu.openOriginal'), ArrowUpRightIcon, onOpenOriginal)}
        {item(
          t(card.saved ? 'feed.saved' : 'feed.save'),
          BookmarkIcon,
          onSave,
          card.saved,
        )}
        <View style={styles.line} />
        {item(t('feed.notForMe'), EyeOffIcon, onHide)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    right: theme.space.sm,
    width: 232,
    overflow: 'hidden',
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: theme.color.action.secondary,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  item: {
    height: ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.space.md,
  },
  label: { ...theme.type.bodyM, color: theme.color.text.primary },
  line: { height: 1, backgroundColor: theme.color.action.secondary },
});
