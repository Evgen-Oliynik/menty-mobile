import { useIsFocused, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppState,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import YoutubeIframe, {
  PLAYER_STATES,
  type YoutubeIframeRef,
} from 'react-native-youtube-iframe';
import { useQueryClient } from '@tanstack/react-query';

import {
  contentControllerSaveProgress,
  feedControllerOpenOriginal,
  useContentControllerGet,
} from '../api/generated/endpoints';
import { patchCard } from '../feed/card-actions';
import { useSeenQueue } from '../feed/seen-queue';
import { useTodayDone } from '../feed/today-done';
import { SAVE_EVERY_MS, usePlayer } from '../player/player';
import { formatTime } from '../player/format-time';
import { HEADER_HEIGHT, ReaderHeader } from '../reader/reader-header';
import { Skeleton } from '../reader/reader';
import {
  useLimitPopupOpen,
  useUsageClaim,
  useUsagePlace,
} from '../usage/usage-provider';
import { theme } from '../theme/tokens';
import { Button } from '../ui/button';
import { ArrowUpRightIcon, CheckIcon } from '../ui/icons';
import { Snackbar } from '../ui/snackbar';
import { SourceChip } from '../ui/source-chip';

/** A saved position this close to the start is not worth returning to. */
const RESUME_AFTER_SEC = 5;
const POLL_MS = 1000;

/**
 * The player page is our own HTML, loaded with this base URL: the app ID as an
 * HTTPS origin, so YouTube receives it as the `Referer`, as its Required Minimum
 * Functionality asks of WebViews. Without a `Referer` it refuses with error 153.
 * https://developers.google.com/youtube/terms/required-minimum-functionality
 */
const PLAYER_BASE_URL = 'https://com.menty.app';

/** A YouTube video, watched in the app. */
export function Viewer({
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
  const { width } = useWindowDimensions();
  const client = useQueryClient();
  const headerTop = insets.top + theme.space.xs;

  const { data, isError, isFetching, refetch } =
    useContentControllerGet(contentItemId);
  const { card, done, toggle, failure, dismissFailure } =
    useTodayDone(contentItemId);
  const seen = useSeenQueue();
  const { pause } = usePlayer();

  // Opening it silences the audio and counts the item as seen.
  useEffect(() => pause(), [pause]);
  useEffect(() => {
    if (card) seen([card]);
  }, [card, seen]);

  const focused = useIsFocused();
  const [foreground, setForeground] = useState(
    AppState.currentState !== 'background',
  );
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setForeground(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  const visible = focused && foreground;

  // The viewer's wish: playing from the start, until it pauses the video
  // itself. A pause forced by `visible` is not one.
  const [wantsPlay, setWantsPlay] = useState(true);
  const [ended, setEnded] = useState(false);
  // The video is running: what the usage clock counts.
  const [running, setRunning] = useState(false);
  useUsageClaim(
    'viewer',
    running && visible ? { surface: 'viewer', contentItemId, fromFeed } : null,
  );
  useUsagePlace(visible && fromFeed);
  // The limit pop-up pauses the video, and it stays paused after the choice.
  const limitOpen = useLimitPopupOpen();
  if (limitOpen && wantsPlay) setWantsPlay(false);
  const [failed, setFailed] = useState(false);
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  const player = useRef<YoutubeIframeRef | null>(null);
  const playing = useRef(false);
  const started = useRef(false);
  const finished = useRef(false);
  const position = useRef(0);
  const savedAt = useRef(0);
  const lengthSec = data?.lengthSec ?? 0;
  const lengthRef = useRef(lengthSec);
  useEffect(() => {
    lengthRef.current = lengthSec;
  }, [lengthSec]);

  const save = useCallback(
    (completed = false) => {
      savedAt.current = Date.now();
      const positionSec = Math.floor(
        completed ? lengthRef.current : position.current,
      );
      // Silent: the next save makes up for it.
      contentControllerSaveProgress(
        contentItemId,
        completed ? { positionSec, completed } : { positionSec },
      ).catch(() => {});
      patchCard(client, contentItemId, {
        positionSec: completed ? 0 : positionSec,
      });
    },
    [client, contentItemId],
  );

  // The position, as it is while the video plays; saved now and then.
  useEffect(() => {
    if (!wantsPlay || !visible || finished.current) return;
    const timer = setInterval(() => {
      player.current
        ?.getCurrentTime()
        .then((sec) => {
          if (!playing.current) return;
          position.current = sec;
          if (Date.now() - savedAt.current >= SAVE_EVERY_MS) save();
        })
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [wantsPlay, visible, save]);

  // Leaving saves where it was. The video stops with the screen.
  useEffect(
    () => () => {
      if (started.current && !finished.current) save();
    },
    [save],
  );

  const onChangeState = (state: PLAYER_STATES) => {
    if (state === PLAYER_STATES.PLAYING) {
      if (!started.current) savedAt.current = Date.now();
      started.current = true;
      playing.current = true;
      finished.current = false;
      setRunning(true);
      setEnded(false);
      setWantsPlay(true);
    } else if (state === PLAYER_STATES.PAUSED) {
      const was = playing.current;
      playing.current = false;
      setRunning(false);
      if (was) {
        const finishPause = () => {
          if (started.current && !finished.current) save();
        };
        player.current
          ?.getCurrentTime()
          .then((sec) => (position.current = sec))
          .catch(() => {})
          .then(finishPause);
      }
      if (visibleRef.current) setWantsPlay(false);
    } else if (state === PLAYER_STATES.ENDED) {
      playing.current = false;
      setRunning(false);
      if (!finished.current) {
        finished.current = true;
        save(true);
      }
      setEnded(true);
      setWantsPlay(false);
    }
  };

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

  const height = Math.round((width * 9) / 16);
  const videoId =
    data.playback?.type === 'youtube' ? data.playback.videoId : '';
  const cannotPlay = failed || !videoId;
  const meta = [data.author?.name, lengthSec ? formatTime(lengthSec) : null]
    .filter(Boolean)
    .join(' · ');
  const start =
    data.positionSec > RESUME_AFTER_SEC ? Math.floor(data.positionSec) : 0;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: headerTop + HEADER_HEIGHT + theme.space.xs,
          paddingBottom: insets.bottom + theme.space.xl,
        }}
      >
        {/* Nothing is drawn over it: the header and the text sit around it. */}
        {cannotPlay ? (
          <View style={[styles.unplayable, { width, height }]}>
            <Text accessibilityRole="alert" style={styles.note}>
              {t('viewer.error')}
            </Text>
            <Button label={t('viewer.watchOnYoutube')} onPress={openOriginal} />
          </View>
        ) : (
          <YoutubeIframe
            ref={player}
            width={width}
            height={height}
            videoId={videoId}
            play={wantsPlay && visible}
            initialPlayerParams={{ start }}
            useLocalHTML
            baseUrlOverride={PLAYER_BASE_URL}
            onChangeState={onChangeState}
            onError={() => setFailed(true)}
            webViewProps={{
              accessibilityLabel: t('viewer.player'),
              onError: () => setFailed(true),
              onHttpError: () => setFailed(true),
            }}
          />
        )}
        <View style={styles.content}>
          <View style={styles.chip}>
            <SourceChip name={data.source.name} iconUrl={data.source.iconUrl} />
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            {data.title}
          </Text>
          {meta ? <Text style={styles.meta}>{meta}</Text> : null}
          {card && (
            <View style={styles.why}>
              <Text style={styles.whyLabel}>{t('feed.whyThis')}</Text>
              <Text style={styles.reason}>{card.reason}</Text>
            </View>
          )}
          {ended && (
            <Text accessibilityRole="header" style={styles.endedTitle}>
              {t('viewer.ended')}
            </Text>
          )}
          {toggle && (
            <Button
              label={t(done ? 'feed.done' : 'reader.end.markDone')}
              icon={
                done ? (
                  <CheckIcon color={theme.color.icon.onBrand} size={18} />
                ) : undefined
              }
              onPress={toggle}
            />
          )}
          <Button
            variant="link"
            label={t('viewer.openOriginal')}
            icon={
              <ArrowUpRightIcon color={theme.color.icon.secondary} size={14} />
            }
            onPress={openOriginal}
          />
        </View>
      </ScrollView>
      <ReaderHeader top={headerTop} onBack={back} />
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
  screen: { flex: 1, backgroundColor: theme.color.bg.base },
  state: { gap: theme.space.md, paddingHorizontal: theme.space.md },
  unplayable: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.md,
    padding: theme.space.md,
    backgroundColor: theme.color.bg.surface,
  },
  content: { gap: theme.space.md, padding: theme.space.md },
  chip: { flexDirection: 'row' },
  title: { ...theme.type.displayTitle, color: theme.color.text.primary },
  meta: { ...theme.type.labelS, color: theme.color.text.secondary },
  note: {
    ...theme.type.bodyS,
    color: theme.color.text.secondary,
    textAlign: 'center',
  },
  why: { gap: theme.space['2xs'] },
  whyLabel: { ...theme.type.labelXS, color: theme.color.text.secondary },
  reason: { ...theme.type.bodyS, color: theme.color.text.secondary },
  endedTitle: { ...theme.type.headingM, color: theme.color.text.primary },
});
