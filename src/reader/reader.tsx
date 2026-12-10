import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  feedControllerOpenOriginal,
  useContentControllerGet,
  useFeedControllerToday,
  useSettingsControllerGet,
} from '../api/generated/endpoints';
import type { ContentResponse } from '../api/generated/model';
import { ApiError } from '../api/http';
import { useCardActions } from '../feed/card-actions';
import { useSeenQueue } from '../feed/seen-queue';
import { useSaveSettings } from '../shell/use-save-settings';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { ArrowUpRightIcon } from '../ui/icons';
import { Snackbar } from '../ui/snackbar';
import { SourceChip } from '../ui/source-chip';
import { Fade } from './fade';
import { minutes } from './minutes';
import { ReaderEnd } from './reader-end';
import { ReaderBlocks } from './reader-blocks';
import { HEADER_HEIGHT, ReaderHeader } from './reader-header';
import { TextSizeSheet } from './text-size-sheet';

const ORIGINAL_SIZE = 52;

/** An article, read in the app. */
export function Reader({ contentItemId }: { contentItemId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerTop = insets.top + theme.space.xs;
  const originalBottom = insets.bottom + theme.space.xs;
  // Snackbars stay clear of the floating ↗.
  const snackBottom = originalBottom + ORIGINAL_SIZE + theme.space.xs;

  const { data, isError, isFetching, refetch } =
    useContentControllerGet(contentItemId);
  const settings = useSettingsControllerGet();
  const { save, failed } = useSaveSettings();
  const scale = settings.data?.readerTextScale ?? 1;
  const [sizing, setSizing] = useState(false);
  const [snackDismissed, setSnackDismissed] = useState(false);

  // The Feed's card for this item, if it is in today's feed.
  const today = useFeedControllerToday({ query: { staleTime: Infinity } });
  const card =
    today.data?.status === 'ready'
      ? today.data.items.find((item) => item.contentItemId === contentItemId)
      : undefined;
  // The server said it is not in today's feed, whatever the cache holds.
  const [gone, setGone] = useState(false);
  // Counts the failures, to give each message its own time.
  const [failure, setFailure] = useState(0);
  const act = useCardActions({
    onError: (error) => {
      if (error instanceof ApiError && error.statusCode === 404) setGone(true);
      else setFailure((count) => count + 1);
    },
  });
  const seen = useSeenQueue();
  useEffect(() => {
    if (card) seen([card]);
  }, [card, seen]);

  const [offset, setOffset] = useState(0);
  const [viewport, setViewport] = useState(0);
  // The article ends here. What may follow it does not count as reading.
  const [articleHeight, setArticleHeight] = useState(0);
  // How far the article scrolls before its end is on screen.
  const distance = articleHeight - viewport;
  let progress = 0;
  if (articleHeight && viewport) {
    // Within a point of the end is the end: offsets are fractions.
    progress =
      offset >= distance - 1 ? 1 : Math.max(0, offset / Math.max(1, distance));
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!data) {
    return (
      <View style={styles.screen}>
        <View
          style={[
            styles.state,
            { paddingTop: headerTop + HEADER_HEIGHT + theme.space.xl },
          ]}
        >
          {isError && !isFetching ? (
            <>
              <Text accessibilityRole="alert" style={styles.note}>
                {t('reader.loadError')}
              </Text>
              <Button
                label={t('reader.retry')}
                onPress={() => void refetch()}
              />
            </>
          ) : (
            <Skeleton />
          )}
        </View>
        <ReaderHeader top={headerTop} onBack={back} />
      </View>
    );
  }

  const openOriginal = () => {
    // It rejects when a browser is already open: there is nothing to do then.
    WebBrowser.openBrowserAsync(data.canonicalUrl).catch(() => {});
    // Not awaited above, as it settles only when the browser is closed. Only a
    // log: nothing to undo or to tell if it fails.
    feedControllerOpenOriginal(contentItemId).catch(() => {});
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        testID="reader-scroll"
        onLayout={({ nativeEvent }) => setViewport(nativeEvent.layout.height)}
        onScroll={({ nativeEvent }) => setOffset(nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View
          testID="article"
          onLayout={({ nativeEvent }) =>
            setArticleHeight(nativeEvent.layout.height)
          }
        >
          {data.imageUrl ? (
            <View>
              <Image
                testID="hero"
                source={{ uri: data.imageUrl }}
                style={styles.hero}
              />
              <Fade to="bottom" style={styles.heroFade} />
            </View>
          ) : (
            <View style={{ height: headerTop + HEADER_HEIGHT }} />
          )}
          <View style={styles.content}>
            <View style={styles.chip}>
              <SourceChip
                name={data.source.name}
                iconUrl={data.source.iconUrl}
              />
            </View>
            <Text accessibilityRole="header" style={styles.title}>
              {data.title}
            </Text>
            {/* A preview's length is the whole article's, not what is here. */}
            <Byline
              author={data.author}
              lengthSec={data.fullText ? data.lengthSec : null}
            />
            <ReaderBlocks blocks={data.blocks} scale={scale} />
            {!data.fullText && (
              <>
                <Text style={styles.note}>{t('reader.preview')}</Text>
                <Button
                  label={t('reader.readOn', { source: data.source.name })}
                  onPress={openOriginal}
                />
              </>
            )}
          </View>
        </View>
        <ReaderEnd
          fullText={data.fullText}
          lengthSec={data.lengthSec}
          source={data.source.name}
          done={card?.state === 'done'}
          onToggleDone={
            card && !gone
              ? () => act(card, 'done', card.state !== 'done')
              : undefined
          }
          onOpenOriginal={openOriginal}
        />
      </ScrollView>

      <Fade to="top" style={[styles.topFade, { height: headerTop }]} />
      <ReaderHeader
        top={headerTop}
        onBack={back}
        article={{
          progress: data.fullText ? progress : null,
          lengthSec: data.lengthSec,
          // A choice before the settings arrive would have nothing to change.
          onTextSize: settings.data ? () => setSizing(true) : undefined,
        }}
      />
      {/* At the end it would cover the end section, which has its own way. */}
      {progress < 1 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('reader.openOriginal')}
          onPress={openOriginal}
          style={[styles.original, { bottom: originalBottom }]}
        >
          <ArrowUpRightIcon color={theme.color.icon.primary} size={20} />
        </Pressable>
      )}

      {/* Under the open sheet nobody would see it: the sheet says it. */}
      {failed && !sizing && !snackDismissed && (
        <Snackbar
          bottom={snackBottom}
          message={t('settings.saveError')}
          onDismiss={() => setSnackDismissed(true)}
        />
      )}
      {failure > 0 && (
        <Snackbar
          key={failure}
          bottom={snackBottom}
          message={t('feed.actionError')}
          onDismiss={() => setFailure(0)}
        />
      )}
      {sizing && (
        <TextSizeSheet
          value={scale}
          error={failed ? t('settings.saveError') : undefined}
          onChange={(readerTextScale) => {
            setSnackDismissed(false);
            save({ readerTextScale });
          }}
          onClose={() => {
            setSizing(false);
            // Read in the sheet: no snackbar to repeat it.
            if (failed) setSnackDismissed(true);
          }}
        />
      )}
    </View>
  );
}

function Byline({
  author,
  lengthSec,
}: Pick<ContentResponse, 'author' | 'lengthSec'>) {
  const { t } = useTranslation();
  if (!author && !lengthSec) return null;

  return (
    <View style={styles.byline}>
      {author && (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={styles.avatar}
        >
          <Text style={styles.initial}>
            {Array.from(author.name?.trim() ?? '')[0]?.toUpperCase()}
          </Text>
        </View>
      )}
      <View style={styles.bylineText}>
        {author && <Text style={styles.author}>{author.name}</Text>}
        {lengthSec ? (
          <Text style={styles.length}>
            {t('reader.minutesRead', { count: minutes(lengthSec) })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Skeleton() {
  const { t } = useTranslation();

  return (
    <View
      accessible
      accessibilityLabel={t('reader.loading')}
      accessibilityState={{ busy: true }}
      style={styles.skeleton}
    >
      <View style={styles.skeletonCover} />
      <View style={[styles.skeletonLine, styles.short]} />
      <View style={styles.skeletonLine} />
      <View style={styles.skeletonLine} />
      <View style={styles.skeletonLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.base },
  state: { gap: theme.space.md, paddingHorizontal: theme.space.md },
  hero: {
    width: '100%',
    aspectRatio: 6 / 5,
    backgroundColor: theme.color.bg.surface,
  },
  heroFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '30%',
  },
  topFade: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { gap: theme.space.md, padding: theme.space.md },
  chip: { flexDirection: 'row' },
  title: { ...theme.type.displayTitle, color: theme.color.text.primary },
  byline: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  avatar: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.brand,
  },
  initial: { ...theme.type.labelM, color: theme.color.text.onBrand },
  bylineText: { flex: 1 },
  author: { ...theme.type.bodyMStrong, color: theme.color.text.primary },
  length: { ...theme.type.labelS, color: theme.color.text.secondary },
  note: { ...theme.type.bodyS, color: theme.color.text.secondary },
  original: {
    position: 'absolute',
    right: theme.space.md,
    width: ORIGINAL_SIZE,
    height: ORIGINAL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.color.glass.fillStrong,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surfaceRaised,
  },
  skeleton: { gap: theme.space.md },
  skeletonCover: {
    aspectRatio: 16 / 9,
    borderRadius: theme.radius.card,
    backgroundColor: theme.color.bg.surface,
  },
  skeletonLine: {
    height: theme.space.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
  },
  short: { width: '35%' },
});
