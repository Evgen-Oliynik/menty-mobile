import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { theme } from '../theme/tokens';
import { Screen } from '../ui/screen';

/** A placeholder until the Settings story builds the real screen. */
export default function Settings() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text accessibilityRole="header" style={styles.title}>
        {t('settings.title')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...theme.type.headingM, color: theme.color.text.primary },
});
