import React from "react";
import Svg, { Circle, Path, Polyline, Rect } from "react-native-svg";

export type SvgIconProps = {
  size?: number;
  color?: string;
  strokeWidth?: number;
};

function makeIcon(renderPaths: () => React.ReactNode) {
  return function Icon({
    size = 20,
    color = "currentColor",
    strokeWidth = 1.8,
  }: SvgIconProps) {
    return (
      <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {renderPaths()}
      </Svg>
    );
  };
}

export const IconHistory = makeIcon(() => (
  <>
    <Path d="M3 3v5h5" />
    <Path d="M3.05 13A9 9 0 1 0 9 3.46" />
    <Path d="M12 7v5l4 2" />
  </>
));

export const IconInfo = makeIcon(() => (
  <>
    <Circle cx="12" cy="12" r="10" />
    <Path d="M12 16v-4" />
    <Path d="M12 8h.01" />
  </>
));

export const IconLink2 = makeIcon(() => (
  <>
    <Path d="M15 7h3a5 5 0 0 1 0 10h-3" />
    <Path d="M9 17H6a5 5 0 0 1 0-10h3" />
    <Path d="M8 12h8" />
  </>
));

export const IconClipboardPaste = makeIcon(() => (
  <>
    <Path d="M16.5 4H18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7.5" />
    <Path d="M8 18H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1.5" />
    <Rect width="8" height="4" x="8" y="2" rx="1" />
  </>
));

export const IconArrowUpRight = makeIcon(() => (
  <Path d="M7 7h10v10M7 17 17 7" />
));

export const IconDownload = makeIcon(() => (
  <>
    <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <Path d="M7 10l5 5 5-5" />
    <Path d="M12 15V3" />
  </>
));

export const IconTrash = makeIcon(() => (
  <>
    <Path d="M3 6h18" />
    <Path d="M19 6v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <Path d="M10 11v6" />
    <Path d="M14 11v6" />
    <Path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </>
));

export const IconCopy = makeIcon(() => (
  <>
    <Rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <Path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </>
));

export const IconCheck = makeIcon(() => <Path d="M20 6 9 17l-5-5" />);

export const IconX = makeIcon(() => <Path d="M18 6 6 18M6 6l12 12" />);

export const IconShare = makeIcon(() => (
  <>
    <Circle cx="18" cy="5" r="3" />
    <Circle cx="6" cy="12" r="3" />
    <Circle cx="18" cy="19" r="3" />
    <Path d="M8.59 13.51l6.83 3.98" />
    <Path d="M15.41 6.51l-6.82 3.98" />
  </>
));

export const IconSparkles = makeIcon(() => (
  <>
    <Path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z" />
    <Polyline points="19 3 19 7" />
    <Polyline points="17 5 21 5" />
  </>
));

export const IconGlobe = makeIcon(() => (
  <>
    <Circle cx="12" cy="12" r="10" />
    <Path d="M2 12h20" />
    <Path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </>
));

export const IconGitHub = makeIcon(() => (
  <Path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
));
