import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SvgUri } from 'react-native-svg';

import { useSourcesControllerList } from '../api/generated/endpoints';
import { ScreenHeader } from '../shell/screen-header';
import { raiseFeedNotice } from '../sources/sources-change';
import { useToggleSource } from '../sources/use-toggle-source';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { Screen } from '../ui/screen';
import { Snackbar } from '../ui/snackbar';

export default function Sources() {
  const { t } = useTranslation();
  const { data, isError, isFetching, refetch } = useSourcesControllerList();
  const { toggle, failed } = useToggleSource();
  const changed = useRef(false);
  // The failure count whose message was shown out.
  const [dismissed, setDismissed] = useState(0);

  // Leaving with a change: the Feed says it will catch up.
  useEffect(
    () => () => {
      if (changed.current) raiseFeedNotice();
    },
    [],
  );

  return (
    <Screen>
      <ScreenHeader title={t('sources.title')} />
      {data ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.intro}>{t('sources.intro')}</Text>
          <View style={styles.card}>
            {data.sources.map((source) => (
              <View key={source.key} style={styles.row}>
                {source.iconUrl ? (
                  <SvgUri uri={source.iconUrl} width={20} height={20} />
                ) : (
                  <View style={styles.noIcon} />
                )}
                <Text style={styles.name}>{source.name}</Text>
                <Switch
                  accessibilityLabel={source.name}
                  value={source.enabled}
                  onValueChange={(enabled) => {
                    changed.current = true;
                    toggle(source.key, enabled);
                  }}
                  trackColor={{
                    true: theme.color.bg.brand,
                    false: theme.color.bg.surfaceRaised,
                  }}
                />
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <View style={styles.waiting}>
          {isError && !isFetching ? (
            <>
              <Text accessibilityRole="alert" style={styles.intro}>
                {t('sources.loadError')}
              </Text>
              <Button
                variant="secondary"
                label={t('sources.retry')}
                onPress={() => void refetch()}
              />
            </>
          ) : (
            <ActivityIndicator color={theme.color.action.primary} />
          )}
        </View>
      )}
      {failed > 0 && dismissed !== failed && (
        <Snackbar
          key={failed}
          message={t('sources.saveError')}
          onDismiss={() => setDismissed(failed)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    ...theme.type.bodyS,
    color: theme.color.text.secondary,
    paddingVertical: theme.space.sm,
  },
  card: {
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    minHeight: 56,
  },
  noIcon: { width: 20, height: 20 },
  name: { ...theme.type.bodyM, flex: 1, color: theme.color.text.primary },
  waiting: { flex: 1, justifyContent: 'center', gap: theme.space.md },
});
