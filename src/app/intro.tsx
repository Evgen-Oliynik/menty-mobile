import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Image,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getOnboardingControllerGetQueryOptions } from '../api/generated/endpoints';
import { SignInSheet } from '../auth/sign-in-sheet';
import { useMe } from '../auth/use-me';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { PageIndicator } from '../ui/page-indicator';

const slides = [
  { key: 'feed', image: require('../../assets/onboarding/slide-1.png') },
  { key: 'you', image: require('../../assets/onboarding/slide-2.png') },
  { key: 'ends', image: require('../../assets/onboarding/slide-3.png') },
] as const;

export default function Intro() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const last = page === slides.length - 1;
  // Not always anonymous here: an account that never finished the quiz is too.
  const isAnonymous = useMe().data?.isAnonymous;
  const [signingIn, setSigningIn] = useState(false);
  const close = () => setSigningIn(false);

  // `Skip` and `Start`: the server says which quiz step comes next.
  const startQuiz = useMutation({
    mutationFn: () =>
      queryClient.fetchQuery(getOnboardingControllerGetQueryOptions()),
    // No `nextKey` means every step is answered: the last one finishes the quiz.
    onSuccess: ({ nextKey }) => router.push(`/quiz/${nextKey ?? 'q6'}`),
  });

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: startQuiz.isPending }}
          disabled={startQuiz.isPending}
          hitSlop={theme.space.xs}
          onPress={() => startQuiz.mutate()}
          style={styles.skip}
        >
          <Text style={styles.skipLabel}>{t('intro.skip')}</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={pager}
        testID="intro-pager"
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) =>
          setPage(Math.round(nativeEvent.contentOffset.x / width))
        }
      >
        {slides.map(({ key, image }) => (
          // Scrolls down only where the screen is too short for the slide.
          <ScrollView
            key={key}
            style={{ width }}
            showsVerticalScrollIndicator={false}
          >
            <Image source={image} style={styles.illustration} />
            <View style={styles.copy}>
              <View>
                <Text style={styles.title}>{t(`intro.${key}.title`)}</Text>
                <Text style={[styles.title, styles.titleBrand]}>
                  {t(`intro.${key}.titleBrand`)}
                </Text>
              </View>
              <Text style={styles.body}>{t(`intro.${key}.body`)}</Text>
            </View>
          </ScrollView>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <PageIndicator page={page} total={slides.length} />
        {startQuiz.isError && (
          <Text accessibilityRole="alert" style={styles.error}>
            {t('intro.error')}
          </Text>
        )}
        <Button
          label={t(last ? 'intro.start' : 'intro.next')}
          disabled={last && startQuiz.isPending}
          onPress={() =>
            last
              ? startQuiz.mutate()
              : pager.current?.scrollTo({ x: (page + 1) * width })
          }
        />
        {isAnonymous && (
          <Button
            variant="text"
            label={t('intro.signIn')}
            onPress={() => setSigningIn(true)}
          />
        )}
      </View>
      {signingIn && <SignInSheet onDone={close} onDismiss={close} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.base },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: theme.space.xl,
    paddingVertical: theme.space.sm,
  },
  skip: { justifyContent: 'center' },
  skipLabel: { ...theme.type.labelM, color: theme.color.text.secondary },
  illustration: { width: '100%', height: undefined, aspectRatio: 1206 / 1275 },
  copy: {
    gap: theme.space.sm,
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.md,
  },
  title: { ...theme.type.displayTitle, color: theme.color.text.primary },
  titleBrand: { color: theme.color.text.brand },
  body: { ...theme.type.bodyM, color: theme.color.text.secondary },
  footer: {
    gap: theme.space.xl,
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.md,
  },
  error: {
    ...theme.type.bodyS,
    textAlign: 'center',
    color: theme.color.text.secondary,
  },
});
