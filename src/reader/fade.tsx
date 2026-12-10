import { type StyleProp, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { theme } from '../theme/tokens';

/** The screen's background fading in or out over what is below it. */
export function Fade({
  to,
  style,
}: {
  /** The edge where the background is solid. */
  to: 'top' | 'bottom';
  style: StyleProp<ViewStyle>;
}) {
  const id = `fade-${to}`;
  return (
    <View pointerEvents="none" style={style}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop
              offset="0"
              stopColor={theme.color.bg.base}
              stopOpacity={to === 'top' ? 1 : 0}
            />
            <Stop
              offset="1"
              stopColor={theme.color.bg.base}
              stopOpacity={to === 'top' ? 0 : 1}
            />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
