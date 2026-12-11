// Every spec gets this in place of the native module. The one player behaves
// like the real one as far as the app reads it; a spec drives it by hand.

type Event = { didJustFinish: boolean; error: string | null };

const listeners = new Set<(event: Event) => void>();

export const player = {
  playing: false,
  isBuffering: false,
  isLoaded: false,
  currentTime: 0,
  duration: 0,
  replace: jest.fn((_source: { uri: string } | null) => {
    Object.assign(player, {
      playing: false,
      isLoaded: false,
      currentTime: 0,
      duration: 0,
    });
  }),
  play: jest.fn(() => {
    player.playing = true;
  }),
  pause: jest.fn(() => {
    player.playing = false;
  }),
  seekTo: jest.fn((sec: number) => {
    player.currentTime = sec;
    return Promise.resolve();
  }),
  setActiveForLockScreen: jest.fn(),
  clearLockScreenControls: jest.fn(),
  addListener: (_name: string, listener: (event: Event) => void) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  },
  /** What the native side reports after a change. */
  emit: (event: Partial<Event> = {}) =>
    listeners.forEach((listener) =>
      listener({ didJustFinish: false, error: null, ...event }),
    ),
};

export const useAudioPlayer = () => player;
export const setAudioModeAsync = jest.fn(() => Promise.resolve());
