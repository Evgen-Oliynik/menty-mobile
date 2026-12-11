import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import {
  useLimitPopupOpen,
  useRemind,
  useUsageLimitMinutes,
} from './usage-provider';

export const REMIND_SHORT_SEC = 60;
export const REMIND_LONG_SEC = 300;

/** The nudge at the daily limit. A tap outside does nothing; Android's back is 1 min. */
export function LimitPopup() {
  const { t } = useTranslation();
  const open = useLimitPopupOpen();
  const remind = useRemind();
  const minutes = useUsageLimitMinutes();
  if (!open) return null;

  return (
    <Modal
      testID="limit-popup"
      transparent
      animationType="fade"
      onRequestClose={() => remind(REMIND_SHORT_SEC)}
    >
      <View style={styles.scrim}>
        <View accessibilityViewIsModal style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('limit.title', { n: minutes })}
          </Text>
          <Text style={styles.body}>{t('limit.body')}</Text>
          <Button
            label={t('limit.remind1')}
            onPress={() => remind(REMIND_SHORT_SEC)}
          />
          <Button
            variant="secondary"
            label={t('limit.remind5')}
            onPress={() => remind(REMIND_LONG_SEC)}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.space.md,
    backgroundColor: theme.color.bg.scrim,
  },
  card: {
    alignSelf: 'stretch',
    gap: theme.space.sm,
    padding: theme.space.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  title: { ...theme.type.headingM, color: theme.color.text.primary },
  body: {
    ...theme.type.bodyM,
    color: theme.color.text.secondary,
    marginBottom: theme.space.sm,
  },
});
