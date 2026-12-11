// The seek bar and the transport buttons of a full-screen player, on a brand
// background. They know nothing of the feed: Calm will use them too.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { theme } from '../theme/tokens';
import { PauseIcon, PlayIcon } from '../ui/icons';
import { formatTime } from './format-time';

const THUMB = 12;
/** The text colour on brand, thinned to a fill. */
export const FAINT_ON_BRAND = `${theme.color.text.onBrand}1F`;

type SeekBarProps = {
  /** Both in seconds. A duration of 0 is not known yet. */
  position: number;
  duration: number;
  onSeek: (sec: number) => void;
  /** A screen reader's step forwards or back. */
  onStep: (direction: 1 | -1) => void;
};

export function SeekBar({ position, duration, onSeek, onStep }: SeekBarProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  // Where the finger is: it seeks once, when lifted.
  const [dragged, setDragged] = useState<number>();
  // The screen position of the track's left edge, taken when a touch starts.
  const left = useRef(0);

  /** The second under the finger, once there is anything to seek in. */
  const at = ({ nativeEvent }: GestureResponderEvent) => {
    if (!width || !duration) return undefined;
    const x = nativeEvent.pageX - left.current;
    return Math.round(Math.min(1, Math.max(0, x / width)) * duration);
  };
  const shown = Math.min(dragged ?? position, duration);
  const percent = duration > 0 ? (shown / duration) * 100 : 0;
  const elapsed = formatTime(shown);

  return (
    <View>
      <View
        testID="seek-bar"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('listener.seek')}
        accessibilityValue={{
          min: 0,
          max: duration,
          now: shown,
          text: t('listener.position', {
            position: elapsed,
            duration: formatTime(duration),
          }),
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) =>
          onStep(nativeEvent.actionName === 'increment' ? 1 : -1)
        }
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        // A swipe that closes the screen must not take a drag away.
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          left.current = event.nativeEvent.pageX - event.nativeEvent.locationX;
          setDragged(at(event));
        }}
        onResponderMove={(event) => setDragged(at(event))}
        onResponderRelease={(event) => {
          setDragged(undefined);
          const sec = at(event);
          if (sec !== undefined) onSeek(sec);
        }}
        onResponderTerminate={() => setDragged(undefined)}
        style={styles.touch}
      >
        {/* No child takes the touch, so `locationX` is measured on the bar. */}
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, { width: `${percent}%` }]} />
          <View style={[styles.thumb, { left: `${percent}%` }]} />
        </View>
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{elapsed}</Text>
        <Text style={styles.time}>
          {t('listener.remaining', { time: formatTime(duration - shown) })}
        </Text>
      </View>
    </View>
  );
}

type TransportProps = {
  /** The button then pauses. */
  playing: boolean;
  onToggle: () => void;
  onSkip: (direction: 1 | -1) => void;
};

/** −15, play or pause, +15. */
export function Transport({ playing, onToggle, onSkip }: TransportProps) {
  const { t } = useTranslation();
  const Icon = playing ? PauseIcon : PlayIcon;

  return (
    <View style={styles.buttons}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('listener.backLabel')}
        onPress={() => onSkip(-1)}
        style={styles.skip}
      >
        <Text style={styles.skipLabel}>{t('listener.back')}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(playing ? 'feed.pause' : 'feed.play')}
        onPress={onToggle}
        style={styles.play}
      >
        <Icon color={theme.color.icon.active} size={26} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('listener.forwardLabel')}
        onPress={() => onSkip(1)}
        style={styles.skip}
      >
        <Text style={styles.skipLabel}>{t('listener.forward')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  touch: { height: 32, justifyContent: 'center' },
  track: {
    height: 4,
    borderRadius: theme.radius.full,
    backgroundColor: FAINT_ON_BRAND,
  },
  fill: {
    height: '100%',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.text.onBrand,
  },
  thumb: {
    position: 'absolute',
    top: (4 - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    marginLeft: -THUMB / 2,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.text.onBrand,
  },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { ...theme.type.dataS, color: theme.color.text.onBrand },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.xl,
  },
  skip: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: FAINT_ON_BRAND,
  },
  skipLabel: { ...theme.type.labelM, color: theme.color.text.onBrand },
  play: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.base,
  },
});
