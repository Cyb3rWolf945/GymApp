import { useEffect, useRef } from 'react';
import { Animated, Platform, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { MascotKind } from '@gymapp/shared';
import { en } from '../copy/en';
import { useReducedMotion } from '../motion';
import { fonts, mascotColors as m, useTheme } from '../theme';
import { MASCOT_SHAPE, MASCOT_VIEWBOX, type MascotMood, mascotMotion, mascotPose } from './mascotLogic';

export type { MascotMood } from './mascotLogic';

interface Props {
  kind: MascotKind;
  mood?: MascotMood;
  /** The dark variant: halo, rim light, black ground shadow, lighter Iron. Follows the theme when not given. */
  dark?: boolean;
  /** The idle bob (a wiggle when cheering). Never moves with reduced motion. */
  bob?: boolean;
  /** Width in px; the height follows the drawing. */
  size?: number;
  /** When the thing around it already names it (a choice card), the drawing is hidden from screen readers. */
  decorative?: boolean;
}

/** The coach's face (docs/DESIGN.md §3), drawn in SVG from the design prototype. */
export function Mascot({ kind, mood = 'happy', dark, bob = true, size = 120, decorative = false }: Props) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const isDark = dark ?? theme.scheme === 'dark';
  const motionKind = mascotMotion(mood, bob, reduced);
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    t.setValue(0);
    if (motionKind === 'none') return;
    const half = motionKind === 'wiggle' ? 220 : 1100;
    const step = (to: number) => Animated.timing(t, { toValue: to, duration: half, useNativeDriver: Platform.OS !== 'web' });
    const loop = Animated.loop(Animated.sequence([step(1), step(-1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [motionKind, t]);
  const transform =
    motionKind === 'wiggle'
      ? [{ rotate: t.interpolate({ inputRange: [-1, 1], outputRange: ['-5deg', '5deg'] }) }]
      : [{ translateY: t.interpolate({ inputRange: [-1, 1], outputRange: [2, -3] }) }];

  const pose = mascotPose(kind, mood);
  const shape = MASCOT_SHAPE[kind];
  const iron = isDark ? m.iron.dark : m.iron.light;
  const deep = kind === 'iron' ? iron.deep : m[kind].deep;
  const ink = kind === 'iron' ? m.white : m.ink;
  const glow = m[kind].glow;
  const extra = isDark ? glow : deep;
  const height = (size * MASCOT_VIEWBOX.height) / MASCOT_VIEWBOX.width;
  const label = en.coach.mascotLabel(en.coach.mascots[kind].name, en.coach.moods[mood]);
  const { eyes } = pose;
  return (
    <View
      testID={`mascot-${kind}-${mood}`}
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={decorative ? undefined : label}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      aria-hidden={decorative}
      style={{ width: size, height }}
    >
      <Animated.View style={{ transform }}>
        <Svg width={size} height={height} viewBox={`0 0 ${MASCOT_VIEWBOX.width} ${MASCOT_VIEWBOX.height}`} aria-hidden style={{ overflow: 'visible' }}>
          {isDark ? <Circle cx={60} cy={72} r={58} fill={glow} opacity={0.16} /> : null}
          <Ellipse cx={60} cy={121} rx={32} ry={4.5} fill={isDark ? m.shadowDark : m.shadow} opacity={isDark ? 0.45 : 0.12} />
          <Path d={pose.arms.left} fill="none" stroke={deep} strokeWidth={9} strokeLinecap="round" />
          <Path d={pose.arms.right} fill="none" stroke={deep} strokeWidth={9} strokeLinecap="round" />
          <Circle cx={pose.hands.left[0]} cy={pose.hands.left[1]} r={6.5} fill={deep} />
          <Circle cx={pose.hands.right[0]} cy={pose.hands.right[1]} r={6.5} fill={deep} />
          {shape.feet ? (
            <>
              <Path d="M34 119 a12 7 0 0 1 24 0 z" fill={deep} />
              <Path d="M62 119 a12 7 0 0 1 24 0 z" fill={deep} />
            </>
          ) : null}
          {kind === 'kett' ? (
            <>
              <Path d="M35 52 C28 18 92 18 85 52" fill="none" stroke={m.kett.deep} strokeWidth={14} strokeLinecap="round" />
              <Rect x={36} y={104} width={48} height={12} rx={6} fill={m.kett.deep} />
              <Rect x={50} y={18} width={20} height={14} rx={5} fill={m.lime} />
              <Path d="M42 50 C40 32 80 32 78 50" fill="none" stroke={m.kett.body} strokeWidth={4} strokeLinecap="round" />
              <Circle cx={60} cy={76} r={38} fill={m.kett.body} />
              <Path d="M60 38 A38 38 0 0 1 60 114 A27 38 0 0 0 60 38Z" fill={m.kett.side} />
              <Ellipse cx={60} cy={78} rx={29} ry={23} fill={m.kett.belly} />
              <Ellipse cx={38} cy={58} rx={8} ry={5} fill={m.kett.shine} transform="rotate(-38 38 58)" />
            </>
          ) : null}
          {kind === 'drop' ? (
            <>
              <Path d="M60 8 C60 8 22 54 22 80 C22 101 39 116 60 116 C81 116 98 101 98 80 C98 54 60 8 60 8Z" fill={m.drop.body} />
              <Path d="M60 8 C60 8 98 54 98 80 C98 101 81 116 60 116 C78 109 89 96 89 80 C89 58 60 8 60 8Z" fill={m.drop.side} />
              <Ellipse cx={60} cy={86} rx={27} ry={21} fill={m.drop.belly} />
              <Ellipse cx={38} cy={66} rx={5} ry={10} fill={m.drop.shine} transform="rotate(22 38 66)" />
            </>
          ) : null}
          {kind === 'blaze' ? (
            <>
              <Path d="M60 6 C74 28 98 44 98 78 C98 100 81 116 60 116 C39 116 22 100 22 78 C22 60 31 49 40 38 C42 52 47 57 52 58 C49 40 52 22 60 6Z" fill={m.blaze.body} />
              <Path d="M98 78 C98 100 81 116 60 116 C78 108 90 96 90 78 C90 56 78 42 68 26 C84 42 98 56 98 78Z" fill={m.blaze.side} />
              <Path d="M32 46 C28 32 34 22 38 14 C42 28 48 34 42 48Z" fill={m.blaze.body} />
              <Path d="M63 50 C72 64 86 72 86 89 C86 104 74 112 60 112 C46 112 34 104 34 89 C34 79 40 72 47 67 C49 75 53 78 56 78 C54 68 57 58 63 50Z" fill={m.blaze.core} />
            </>
          ) : null}
          {kind === 'iron' ? (
            <>
              <Circle cx={60} cy={70} r={46} fill={iron.rim} />
              <Path d="M60 24 A46 46 0 0 1 60 116 A34 46 0 0 0 60 24Z" fill={iron.side} />
              <Circle cx={60} cy={70} r={37} fill="none" stroke={iron.ring} strokeWidth={4} />
              <Circle cx={60} cy={82} r={25} fill={iron.hub} />
              <SvgText x={60} y={113} textAnchor="middle" fontFamily={fonts.title} fontSize={8} fill={m.iron.label}>20 KG</SvgText>
              <Path d="M16 52 Q60 32 104 52 L103 64 Q60 44 17 64Z" fill={m.iron.band} />
              <Path d="M102 54 L118 46 L115 58Z M102 60 L116 70 L104 70Z" fill={m.iron.bandDeep} />
            </>
          ) : null}
          {isDark ? <Path d={shape.rim} fill="none" stroke={glow} strokeWidth={3} strokeLinecap="round" opacity={0.85} /> : null}
          <Circle cx={pose.cheeks.left} cy={pose.cheeks.y} r={5.5} fill={m.cheek} opacity={0.7} />
          <Circle cx={pose.cheeks.right} cy={pose.cheeks.y} r={5.5} fill={m.cheek} opacity={0.7} />
          {eyes.open ? (
                <>
                  <Circle cx={eyes.left} cy={eyes.y} r={10.5} fill={m.white} />
                  <Circle cx={eyes.right} cy={eyes.y} r={10.5} fill={m.white} />
                  <Circle cx={eyes.left + eyes.lookX} cy={eyes.y + eyes.lookY} r={6.2} fill={m.ink} />
                  <Circle cx={eyes.right + eyes.lookX} cy={eyes.y + eyes.lookY} r={6.2} fill={m.ink} />
                  <Circle cx={eyes.left + eyes.lookX - 2} cy={eyes.y + eyes.lookY - 2} r={2} fill={m.white} />
                  <Circle cx={eyes.right + eyes.lookX - 2} cy={eyes.y + eyes.lookY - 2} r={2} fill={m.white} />
                </>
          ) : null}
          {pose.lids ? <Path d={pose.lids} fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" /> : null}
          {pose.brows ? <Path d={pose.brows} fill="none" stroke={ink} strokeWidth={4} strokeLinecap="round" /> : null}
          <Path d={pose.mouth} fill={pose.mouthFilled ? ink : 'none'} stroke={ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
          {mood === 'cheer' ? (
            <>
              <Path d={pose.tongue} fill={m.tongue} />
              <Path d="M12 18 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3Z" fill={m.star} />
              <Path d="M106 10 l2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4Z" fill={m.lime} stroke={m.limeEdge} strokeWidth={1} />
            </>
          ) : null}
          {mood === 'sad' ? <Path d={pose.tear} fill={m.tear} stroke={m.tearEdge} strokeWidth={1.5} /> : null}
          {mood === 'sleep' ? (
            <>
              <SvgText x={94} y={30} fontFamily={fonts.title} fontSize={18} fill={extra}>z</SvgText>
              <SvgText x={106} y={16} fontFamily={fonts.title} fontSize={12} fill={extra}>z</SvgText>
            </>
          ) : null}
          {mood === 'think' ? (
            <>
              <Circle cx={100} cy={30} r={3} fill={extra} />
              <Circle cx={108} cy={20} r={4} fill={extra} />
              <Circle cx={116} cy={8} r={5} fill={extra} />
            </>
          ) : null}
        </Svg>
      </Animated.View>
    </View>
  );
}
