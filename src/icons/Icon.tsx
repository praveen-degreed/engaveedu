import { memo } from 'react';
import Svg, { Path, SvgAst, parse } from 'react-native-svg';
import { useLook } from '../ui/look';
import { HOUSE, LINES, PICS } from './art';
import type { LineName, PicName } from './names';

/** Icons are decoration: the label beside them, or on the button around them, is what gets read out. */
const HIDDEN = {
  accessible: false,
  importantForAccessibility: 'no',
  accessibilityElementsHidden: true,
  focusable: false,
} as const;

/** Each drawing is parsed once, then shared by every copy on screen. */
const parsed = new Map<string, ReturnType<typeof parse>>();
function getArt(xml: string) {
  let ast = parsed.get(xml);
  if (ast === undefined) {
    ast = parse(xml);
    parsed.set(xml, ast);
  }
  return ast;
}

// Sizes are rounded because react-native-svg cuts the view to a whole number but not the drawing.
export const Pic = memo(function Pic({ name, size = 44 }: { name: PicName; size?: number }) {
  const px = Math.round(size);
  return <SvgAst ast={getArt(PICS[name])} override={{ ...HIDDEN, width: px, height: px }} />;
});

export const Line = memo(function Line({ name, size = 22, color }: { name: LineName; size?: number; color?: string }) {
  const look = useLook();
  const px = Math.round(size);
  return (
    <Svg
      {...HIDDEN}
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? look.ink}
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d={LINES[name]} />
    </Svg>
  );
});

export const HouseArt = memo(function HouseArt({ width = 320 }: { width?: number }) {
  const px = Math.round(width);
  return <SvgAst ast={getArt(HOUSE)} override={{ ...HIDDEN, width: px, height: Math.round((px * 190) / 320) }} />;
});
