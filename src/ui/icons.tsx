import Svg, { Path } from 'react-native-svg';

type IconProps = { color: string; size: number };
type StrokeIconProps = IconProps & {
  /** Paints the inside of the outline too. */
  filled?: boolean;
};

function strokeIcon(d: string) {
  return function Icon({ color, size, filled }: StrokeIconProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d={d}
          fill={filled ? color : 'none'}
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

export const FeedIcon = strokeIcon(
  'm12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83ZM2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17',
);
export const CalmIcon = strokeIcon(
  'M12.8 19.6A2 2 0 1 0 14 16H2M17.5 8a2.5 2.5 0 1 1 2 4H2M9.8 4.4A2 2 0 1 1 11 8H2',
);
export const PulseIcon = strokeIcon(
  'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7ZM3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27',
);
export const TalkIcon = strokeIcon('M7.9 20A9 9 0 1 0 4 16.1L2 22Z');
export const BellIcon = strokeIcon(
  'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
);
export const UserIcon = strokeIcon(
  'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
);
export const ClockIcon = strokeIcon(
  'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
);
export const LockIcon = strokeIcon('M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5Z');
export const ChevronRightIcon = strokeIcon('m9 18 6-6-6-6');
export const HeadphonesIcon = strokeIcon(
  'M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3',
);
export const MoreIcon = strokeIcon('M5 12h.01M12 12h.01M19 12h.01');
export const ArrowUpRightIcon = strokeIcon('M7 7h10v10M7 17 17 7');
export const BookmarkIcon = strokeIcon(
  'm19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z',
);
export const EyeOffIcon = strokeIcon(
  'M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10 10 0 0 1 12 5c7 0 10 7 10 7a13 13 0 0 1-1.67 2.68M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.39-1.61M2 2l20 20',
);
export const BookIcon = strokeIcon(
  'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3Z',
);
export const PlayIcon = strokeIcon('M7 4v16l13-8Z');
export const PauseIcon = strokeIcon('M8 5v14M16 5v14');
export const InfoIcon = strokeIcon(
  'M12 16v-4M12 8h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
);
export const SearchIcon = strokeIcon(
  'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3',
);
export const CloseIcon = strokeIcon('M18 6 6 18M6 6l12 12');

/** A filled scalloped badge with a check cut into it in `checkColor`. */
export function BadgeCheckIcon({
  color,
  checkColor,
  size,
}: IconProps & { checkColor: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"
        fill={color}
      />
      <Path
        d="m8 12 2.7 2.7L16 9.5"
        stroke={checkColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
