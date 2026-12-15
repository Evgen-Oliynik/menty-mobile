import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import {
  type AudioPlayer,
  type AudioStatus,
  setAudioModeAsync,
  useAudioPlayer,
} from 'expo-audio';
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  contentControllerGet,
  contentControllerSaveProgress,
  getContentControllerGetQueryKey,
} from '../api/generated/endpoints';
import type { ContentResponse } from '../api/generated/model';
import { onSessionReplaced } from '../api/http';
import { patchCard } from '../feed/card-actions';

export const SAVE_EVERY_MS = 10_000;
export const SKIP_SEC = 15;
/** A saved position this close to the start is not worth returning to. */
const RESUME_AFTER_SEC = 5;

export type PlayerStatus = 'loading' | 'playing' | 'paused' | 'ended' | 'error';

export type PlayerItem = {
  contentItemId: string;
  /** Opened from the feed, not from the Library. */
  fromFeed: boolean;
  /** Known once its request has answered. */
  content?: ContentResponse;
};

type State = { item?: PlayerItem; status?: PlayerStatus };
type Progress = { position: number; duration: number };

type Actions = {
  play: (contentItemId: string, fromFeed: boolean) => void;
  pause: () => void;
  resume: () => void;
  /** To a second of the item. */
  seek: (sec: number) => void;
  /** By `SKIP_SEC`, forwards or back. */
  skip: (direction: 1 | -1) => void;
  stop: () => void;
  /** Drops the item without saving: it belonged to another user. */
  reset: () => void;
};

/** One item from the request for it until another takes its place. */
type Session = {
  id: string;
  fromFeed: boolean;
  content?: ContentResponse;
  /** `buffering`: the player has the source and has not loaded it yet. */
  phase: 'fetching' | 'buffering' | 'seeking' | 'started';
  /** The user wants it to play. */
  wanted: boolean;
  /** It was playing when last looked at, so a stop is a pause to save. */
  wasPlaying: boolean;
  ended: boolean;
  failed: boolean;
  savedAt: number;
};

const IDLE: State = {};
const NO_PROGRESS: Progress = { position: 0, duration: 0 };

function createController(
  native: AudioPlayer,
  client: QueryClient,
  setState: Dispatch<SetStateAction<State>>,
  setProgress: Dispatch<SetStateAction<Progress>>,
) {
  let session: Session | undefined;
  // One at a time: a late save must not overwrite the completion after it.
  let saves = Promise.resolve();

  const show = (s: Session, status: PlayerStatus) =>
    setState((last) =>
      last.status === status &&
      last.item?.contentItemId === s.id &&
      last.item.fromFeed === s.fromFeed &&
      last.item.content === s.content
        ? last
        : {
            status,
            item: {
              contentItemId: s.id,
              fromFeed: s.fromFeed,
              content: s.content,
            },
          },
    );

  const showProgress = (position: number, duration: number) =>
    setProgress((last) =>
      last.position === Math.floor(position) && last.duration === duration
        ? last
        : { position: Math.floor(position), duration },
    );

  const durationOf = (s: Session) =>
    native.duration || s.content?.lengthSec || 0;

  const save = (s: Session, completed = false) => {
    s.savedAt = Date.now();
    const positionSec = Math.floor(
      completed ? durationOf(s) : native.currentTime,
    );
    saves = saves
      .then(() =>
        contentControllerSaveProgress(
          s.id,
          completed ? { positionSec, completed } : { positionSec },
        ),
      )
      // Silent: the next save makes up for it.
      .catch(() => {});
    patchCard(client, s.id, { positionSec: completed ? 0 : positionSec });
  };

  const silence = () => {
    native.pause();
    native.clearLockScreenControls();
  };

  /** Saves the item under way and takes it out of the player. */
  const leave = () => {
    const s = session;
    session = undefined;
    // After the end or a failure the position is not one to return to.
    if (s?.phase === 'started' && !s.ended && !s.failed) save(s);
    silence();
  };

  const fail = (s: Session) => {
    s.failed = true;
    silence();
    show(s, 'error');
  };

  /** Brings the state up to what the native player is doing. */
  const sync = (event?: Pick<AudioStatus, 'didJustFinish' | 'error'>) => {
    const s = session;
    // While fetching, the player still holds the item before this one.
    if (!s || s.failed || s.phase === 'fetching') return;
    if (event?.error) return fail(s);
    // The live properties, not the event's: an event of the item before can
    // arrive after the source was replaced.
    if (s.phase === 'buffering' && native.isLoaded) void start(s);
    if (s.phase !== 'started') return;

    if (event?.didJustFinish && !s.ended) {
      s.ended = true;
      s.wanted = s.wasPlaying = false;
      // Android would otherwise start by itself on a later seek.
      native.pause();
      save(s, true);
      showProgress(durationOf(s), durationOf(s));
      show(s, 'ended');
      return;
    }
    // Playing may have started or stopped on the lock screen.
    if (native.playing) {
      if (!s.wasPlaying) s.savedAt = Date.now();
      else if (Date.now() - s.savedAt >= SAVE_EVERY_MS) save(s);
      s.ended = false;
      s.wanted = s.wasPlaying = true;
      show(s, 'playing');
    } else if (s.ended) {
      return;
    } else if (s.wanted && (native.isBuffering || !s.wasPlaying)) {
      show(s, 'loading');
    } else {
      if (s.wasPlaying) save(s);
      s.wanted = s.wasPlaying = false;
      show(s, 'paused');
    }
    showProgress(native.currentTime, durationOf(s));
  };

  const start = async (s: Session) => {
    s.phase = 'seeking';
    const content = s.content!;
    if (content.positionSec > RESUME_AFTER_SEC) {
      await native.seekTo(content.positionSec).catch(() => {});
      if (session !== s || s.failed) return;
    }
    s.phase = 'started';
    native.setActiveForLockScreen(
      true,
      {
        title: content.title,
        artist: content.source.name,
        artworkUrl: content.imageUrl ?? undefined,
      },
      {
        showSeekBackward: true,
        showSeekForward: true,
        seekBackwardIntervalSeconds: SKIP_SEC,
        seekForwardIntervalSeconds: SKIP_SEC,
      },
    );
    if (s.wanted) native.play();
    sync();
  };

  const load = async (s: Session) => {
    let content: ContentResponse;
    try {
      // The position it asks for may be the one being saved.
      await saves;
      content = await client.fetchQuery({
        queryKey: getContentControllerGetQueryKey(s.id),
        queryFn: () => contentControllerGet(s.id),
        staleTime: 0,
      });
    } catch {
      if (session === s) fail(s);
      return;
    }
    if (session !== s) return;
    s.content = content;
    if (content.playback?.type !== 'audio') return fail(s);
    s.phase = 'buffering';
    const { positionSec, lengthSec } = content;
    showProgress(
      positionSec > RESUME_AFTER_SEC ? positionSec : 0,
      lengthSec ?? 0,
    );
    show(s, 'loading');
    native.replace({ uri: content.playback.audioUrl });
  };

  const pause = () => {
    const s = session;
    if (!s || s.failed || s.ended) return;
    s.wanted = false;
    if (s.phase === 'started') {
      native.pause();
      if (s.wasPlaying) save(s);
      s.wasPlaying = false;
    }
    show(s, 'paused');
  };

  const resume = () => {
    const s = session;
    if (!s || s.failed) return;
    s.wanted = true;
    if (s.phase !== 'started') return show(s, 'loading');
    const play = () => {
      native.play();
      sync();
    };
    if (!s.ended) return play();
    // From the start again: at the end there is nothing left to play.
    s.ended = false;
    void native.seekTo(0).then(() => {
      if (session === s && s.wanted) play();
    });
  };

  const play = (contentItemId: string, fromFeed: boolean) => {
    if (session?.id === contentItemId && !session.failed) {
      session.fromFeed = fromFeed;
      return resume();
    }
    leave();
    const s: Session = {
      id: contentItemId,
      fromFeed,
      phase: 'fetching',
      wanted: true,
      wasPlaying: false,
      ended: false,
      failed: false,
      savedAt: 0,
    };
    session = s;
    showProgress(0, 0);
    show(s, 'loading');
    void load(s);
  };

  const seek = (sec: number) => {
    const s = session;
    if (!s || s.failed || s.phase !== 'started') return;
    const to = Math.min(Math.max(sec, 0), durationOf(s));
    if (s.ended) {
      s.ended = false;
      show(s, 'paused');
    }
    showProgress(to, durationOf(s));
    void native.seekTo(to).catch(() => {});
  };

  const skip = (direction: 1 | -1) =>
    seek(native.currentTime + direction * SKIP_SEC);

  const clear = () => {
    native.replace(null);
    setState(IDLE);
    setProgress(NO_PROGRESS);
  };

  const stop = () => {
    leave();
    clear();
  };

  /** Drops the item without saving: it belonged to another user. */
  const reset = () => {
    session = undefined;
    silence();
    clear();
  };

  const actions: Actions = { play, pause, resume, seek, skip, stop, reset };
  return { actions, sync };
}

const PlayerContext = createContext<(State & Actions) | null>(null);
// Apart, so that the passing seconds redraw only what shows them.
const ProgressContext = createContext<Progress>(NO_PROGRESS);

/** Owns the app's one audio player. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const native = useAudioPlayer(null, { updateInterval: 500 });
  const client = useQueryClient();
  const [state, setState] = useState<State>(IDLE);
  const [progress, setProgress] = useState<Progress>(NO_PROGRESS);
  const [controller] = useState(() =>
    createController(native, client, setState, setProgress),
  );

  useEffect(() => {
    // `doNotMix` is what gives the app the lock-screen controls.
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const subscription = native.addListener(
      'playbackStatusUpdate',
      controller.sync,
    );
    const unsubscribe = onSessionReplaced(controller.actions.reset);
    return () => {
      subscription.remove();
      unsubscribe();
    };
  }, [native, controller]);

  const value = useMemo(
    () => ({ ...state, ...controller.actions }),
    [state, controller],
  );

  return (
    <PlayerContext value={value}>
      <ProgressContext value={progress}>{children}</ProgressContext>
    </PlayerContext>
  );
}

/** The current item, what it is doing, and the controls. */
export function usePlayer() {
  const player = useContext(PlayerContext);
  if (!player) throw new Error('usePlayer needs a PlayerProvider');
  return player;
}

/** Where the current item is, in whole seconds, and how long it is. */
export const usePlayerProgress = () => useContext(ProgressContext);
