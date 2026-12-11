import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useEffectEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { feedControllerOpenOriginal } from '../api/generated/endpoints';
import { useTodayDone } from '../feed/today-done';
import { theme } from '../theme/tokens';
import { ArrowUpRightIcon, CheckIcon, CloseIcon } from '../ui/icons';
import { Snackbar } from '../ui/snackbar';
import { useUsagePlace } from '../usage/usage-provider';
import { usePlayer, usePlayerProgress } from './player';
import { FAINT_ON_BRAND, SeekBar, Transport } from './transport';

/** The full-screen player of one item. Closing it leaves the audio playing. */
export function Listener({
  contentItemId,
  fromFeed = false,
}: {
  contentItemId: string;
  /** Opened from the Feed tab, not from the Library. */
  fromFeed?: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { item, status, play, pause, seek, skip } = usePlayer();
  const progress = usePlayerProgress();
  const { done, toggle, failure, dismissFailure } = useTodayDone(contentItemId);

  const current = item?.contentItemId === contentItemId ? item : undefined;
  const content = current?.content;
  const active = current && (status === 'playing' || status === 'loading');
  const ended = current && status === 'ended';
  useUsagePlace(current?.fromFeed ?? fromFeed);
  const start = () => play(contentItemId, current?.fromFeed ?? fromFeed);

  // Opened by its address alone, with the item not in the player yet. Only
  // then: a pause must survive a visit.
  const load = useEffectEvent(() => {
    if (!current) start();
  });
  useEffect(() => load(), []);

  const close = () =>
    router.canGoBack() ? router.back() : router.replace('/');
  const openOriginal = (url: string) => {
    // It rejects when a browser is already open: there is nothing to do then.
    WebBrowser.openBrowserAsync(url).catch(() => {});
    // Not awaited above, as it settles only when the browser is closed. Only a
    // log: nothing to undo or to tell if it fails.
    feedControllerOpenOriginal(contentItemId).catch(() => {});
  };

  const doneColor = ended ? theme.color.text.brand : theme.color.text.onBrand;

  return (
    <View style={styles.screen}>
      <View style={[styles.top, { paddingTop: insets.top + theme.space.xs }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('listener.close')}
          onPress={close}
          style={styles.close}
        >
          <CloseIcon color={theme.color.icon.primary} size={20} />
        </Pressable>
        {content && (
          <View style={styles.heading}>
            <Text style={styles.source}>{content.source.name}</Text>
            <Text
              accessibilityRole="header"
              numberOfLines={3}
              style={styles.title}
            >
              {content.title}
            </Text>
          </View>
        )}
        <View style={styles.stage}>
          {content?.imageUrl && (
            <Image
              testID="listener-artwork"
              source={{ uri: content.imageUrl }}
              style={styles.artwork}
            />
          )}
        </View>
        {current && status === 'error' && (
          <Text accessibilityRole="alert" style={styles.error}>
            {t('feed.playError')}
          </Text>
        )}
      </View>

      <View
        style={[
          styles.panel,
          { paddingBottom: insets.bottom + theme.space.md },
        ]}
      >
        <SeekBar
          position={current ? progress.position : 0}
          duration={current ? progress.duration : 0}
          onSeek={seek}
          onStep={skip}
        />
        <Transport
          playing={!!active}
          onToggle={() => (active ? pause() : start())}
          onSkip={skip}
        />
        {ended && (
          <Text accessibilityRole="header" style={styles.ended}>
            {t('listener.ended')}
          </Text>
        )}
        <View style={styles.actions}>
          {toggle && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(done ? 'feed.done' : 'reader.end.markDone')}
              accessibilityState={{ selected: done }}
              onPress={toggle}
              style={[styles.done, ended && styles.emphasised]}
            >
              {done && <CheckIcon color={doneColor} size={18} />}
              <Text style={[styles.doneLabel, { color: doneColor }]}>
                {t(done ? 'feed.done' : 'reader.end.markDone')}
              </Text>
            </Pressable>
          )}
          {content && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('reader.openOriginal')}
              onPress={() => openOriginal(content.canonicalUrl)}
              style={styles.original}
            >
              <ArrowUpRightIcon color={theme.color.icon.onBrand} size={20} />
            </Pressable>
          )}
        </View>
      </View>

      {failure > 0 && (
        <Snackbar
          key={failure}
          bottom={insets.bottom + theme.space.xs}
          message={t('feed.actionError')}
          onDismiss={dismissFailure}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.brand },
  top: {
    flex: 1,
    gap: theme.space.md,
    paddingHorizontal: theme.space.md,
    paddingBottom: theme.space.xl,
    borderBottomLeftRadius: theme.radius.card,
    borderBottomRightRadius: theme.radius.card,
    backgroundColor: theme.color.bg.base,
  },
  close: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  heading: { gap: theme.space.xs },
  source: { ...theme.type.labelXS, color: theme.color.text.secondary },
  title: { ...theme.type.headingL, color: theme.color.text.primary },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  artwork: {
    height: '100%',
    maxHeight: 320,
    maxWidth: '100%',
    aspectRatio: 1,
    borderRadius: theme.radius.card,
  },
  error: {
    ...theme.type.bodyS,
    color: theme.color.text.secondary,
    textAlign: 'center',
  },
  panel: {
    gap: theme.space.md,
    paddingHorizontal: theme.space.xl,
    paddingTop: theme.space.sm,
  },
  ended: {
    ...theme.type.headingM,
    color: theme.color.text.onBrand,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.space.xs,
  },
  done: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.xs,
    minHeight: 52,
    borderRadius: theme.radius.full,
    backgroundColor: FAINT_ON_BRAND,
  },
  emphasised: { backgroundColor: theme.color.bg.base },
  doneLabel: theme.type.labelButton,
  original: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: FAINT_ON_BRAND,
  },
});
