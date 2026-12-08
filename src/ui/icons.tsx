import Svg, { Path } from 'react-native-svg';

type IconProps = { color: string; size: number };

function strokeIcon(d: string) {
  return function Icon({ color, size }: IconProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d={d}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  };
}

export const MinusIcon = strokeIcon('M5 12h14');
export const PlusIcon = strokeIcon('M5 12h14M12 5v14');
export const CheckIcon = strokeIcon('M20 6 9 17l-5-5');
export const ChevronLeftIcon = strokeIcon('m15 18-6-6 6-6');
