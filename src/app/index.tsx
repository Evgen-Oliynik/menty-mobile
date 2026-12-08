import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme/tokens';

export default function Index() {
  const { t } = useTranslation();

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{t('app.name')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.bg.base,
  },
  title: { ...theme.type.headingL, color: theme.color.text.primary },
});
