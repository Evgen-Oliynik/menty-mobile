import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useOnboardingControllerPlan } from '../api/generated/endpoints';
import { SignInSheet } from '../auth/sign-in-sheet';
import { useMe } from '../auth/use-me';
import { buildPlanCopy, type Segment } from '../onboarding/plan-copy';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { Screen } from '../ui/screen';

function Reason({ parts }: { parts: Segment[] }) {
  return (
    <Text style={styles.reason}>
      {parts.map(({ text, strong }, i) => (
        <Text key={i} style={strong ? styles.strong : undefined}>
          {text}
        </Text>
      ))}
    </Text>
  );
}

function Row({
  value,
  body,
  reason,
}: {
  value?: string;
  body: string;
  reason: Segment[];
}) {
  return (
    <View style={styles.row}>
      <View style={styles.line}>
        {value && <Text style={styles.value}>{value}</Text>}
        <Text style={[styles.body, !value && styles.bodyOnly]}>{body}</Text>
      </View>
      <Reason parts={reason} />
    </View>
  );
}

export default function Plan() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data, isError, isFetching, refetch } = useOnboardingControllerPlan();
  const me = useMe();
  const [signingIn, setSigningIn] = useState(false);

  const copy = data && buildPlanCopy(data, i18n.t.bind(i18n));

  const toFeed = () => {
    // The quiz must not be reachable by going back from the tabs.
    router.dismissAll();
    router.replace('/feed');
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.label}>{t('plan.label')}</Text>
        {copy ? (
          <>
            <Text accessibilityRole="header" style={styles.title}>
              {copy.hardestTitle}
              {'\n'}
              <Text style={styles.titleBrand}>{copy.goalTitle}</Text>
            </Text>
            <View style={styles.rows}>
              <Row {...copy.feed} />
              <Row {...copy.time} />
              <Row body={copy.topics.title} reason={copy.topics.reason} />
            </View>
            {copy.footer && <Text style={styles.footer}>{copy.footer}</Text>}
          </>
        ) : (
          <View style={styles.waiting}>
            {isError && !isFetching ? (
              <>
                <Text accessibilityRole="alert" style={styles.footer}>
                  {t('plan.loadError')}
                </Text>
                <Button
                  variant="secondary"
                  label={t('plan.retry')}
                  onPress={() => void refetch()}
                />
              </>
            ) : (
              <ActivityIndicator color={theme.color.action.primary} />
            )}
          </View>
        )}
      </ScrollView>
      <View style={styles.actions}>
        <Button
          label={t('plan.confirm')}
          // Until `/me` answers, nobody knows whether to offer an account.
          disabled={!copy || me.isLoading}
          onPress={() => (me.data?.isAnonymous ? setSigningIn(true) : toFeed())}
        />
        <Button
          variant="link"
          label={t('plan.adjust')}
          disabled={!copy}
          onPress={() => router.push('/quiz/q1_drains')}
        />
      </View>
      {signingIn && (
        <SignInSheet allowNotNow onDone={toFeed} onDismiss={toFeed} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: theme.space.md,
    paddingVertical: theme.space.xl,
  },
  label: { ...theme.type.labelXS, color: theme.color.text.secondary },
  title: { ...theme.type.displayTitle, color: theme.color.text.primary },
  titleBrand: { color: theme.color.text.brand },
  rows: { gap: theme.space.xl },
  row: { gap: theme.space.xs },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.space.sm,
    flexWrap: 'wrap',
  },
  value: { ...theme.type.displayValue, color: theme.color.text.primary },
  body: { ...theme.type.bodyM, color: theme.color.text.secondary },
  bodyOnly: { ...theme.type.headingM, color: theme.color.text.primary },
  reason: { ...theme.type.bodyS, color: theme.color.text.secondary },
  strong: { color: theme.color.text.brand },
  footer: { ...theme.type.bodyS, color: theme.color.text.secondary },
  waiting: { flexGrow: 1, justifyContent: 'center', gap: theme.space.md },
  actions: { gap: theme.space.xs, paddingVertical: theme.space.md },
});
