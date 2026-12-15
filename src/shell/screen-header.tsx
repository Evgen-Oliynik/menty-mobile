import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';
import { ChevronLeftIcon } from '../ui/icons';

/** Back, and a centred title when there is one. */
export function ScreenHeader({
  title,
  backDisabled = false,
}: {
  title?: string;
  backDisabled?: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settings.back')}
        accessibilityState={{ disabled: backDisabled }}
        disabled={backDisabled}
        hitSlop={theme.space.xs}
        onPress={() => router.back()}
        style={[styles.back, backDisabled && styles.backOff]}
      >
        <ChevronLeftIcon color={theme.color.icon.primary} size={20} />
      </Pressable>
      {title && (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      )}
      <View style={styles.back} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.space.xs,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  backOff: { opacity: 0.4 },
  title: { ...theme.type.headingM, color: theme.color.text.primary },
});
