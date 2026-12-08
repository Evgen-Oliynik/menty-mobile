import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type GestureResponderEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { theme } from '../theme/tokens';
import { MAX_HOURS } from './q2';

/** The fill at 0 h: wide enough for the value and the handle. */
const MIN_FILL = 86;

type HoursSliderProps = {
  hours: number;
  /** The value as shown, e.g. `3h`. */
  valueText: string;
  onChange: (hours: number) => void;
};

export function HoursSlider({ hours, valueText, onChange }: HoursSliderProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  // The screen position of the track's left edge, taken when a touch starts.
  const left = useRef(0);

  const set = (next: number) =>
    onChange(Math.min(MAX_HOURS, Math.max(0, next)));
  const touch = ({ nativeEvent }: GestureResponderEvent) => {
    if (width <= MIN_FILL) return;
    const x = nativeEvent.pageX - left.current;
    set(Math.round(((x - MIN_FILL) / (width - MIN_FILL)) * MAX_HOURS));
  };

  return (
    <View
      testID="hours-slider"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('quiz.q2.slider')}
      accessibilityValue={{
        min: 0,
        max: MAX_HOURS,
        now: hours,
        text: valueText,
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) =>
        set(hours + (nativeEvent.actionName === 'increment' ? 1 : -1))
      }
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      // The surrounding scroll view must not take a drag away.
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        left.current = event.nativeEvent.pageX - event.nativeEvent.locationX;
        touch(event);
      }}
      onResponderMove={touch}
      style={styles.track}
    >
      {/* No child takes the touch, so `locationX` is measured on the track. */}
      <View pointerEvents="none" style={styles.inner}>
        <Text style={styles.end}>
          {t('quiz.q2.hoursMax', { hours: MAX_HOURS })}
        </Text>
        <View
          style={[
            styles.fill,
            {
              width:
                MIN_FILL + (hours / MAX_HOURS) * Math.max(0, width - MIN_FILL),
            },
          ]}
        >
          <Text style={styles.value}>{valueText}</Text>
          <View style={styles.handle} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 64,
    overflow: 'hidden',
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.glass.fillStrong,
  },
  inner: { flex: 1, justifyContent: 'center' },
  end: {
    ...theme.type.headingM,
    alignSelf: 'flex-end',
    paddingHorizontal: theme.space.xl,
    color: theme.color.text.secondary,
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: theme.space.xl,
    paddingRight: theme.space.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.action.primary,
  },
  value: { ...theme.type.headingM, color: theme.color.text.onBrand },
  handle: {
    width: theme.space['2xs'],
    height: theme.space.xl,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.text.secondary,
  },
});
