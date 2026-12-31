import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { bodyFig } from '../theme/tokens';

export type BodyFigTone = 'violet' | 'lime' | 'white';
export type BodyFigHeat = 'none' | 'push' | 'legs' | 'all';

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const r = (v: number) => Math.round(v * 10) / 10;
const P = (...parts: (number | string)[]) => parts.map((v) => (typeof v === 'number' ? r(v) : v)).join(' ');
const ell = (cx: number, cy: number, rx: number, ry: number) =>
  P('M', cx - rx, cy, 'a', rx, ry, 0, 1, 0, 2 * rx, 0, 'a', rx, ry, 0, 1, 0, -2 * rx, 0);

interface Props {
  kg?: number;
  fat?: number;
  muscle?: number;
  sex?: string | null;
  angle?: number;
  heat?: BodyFigHeat;
  outline?: boolean;
  tone?: BodyFigTone;
  width?: number | `${number}%`;
  height?: number | `${number}%`;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * The flat body figure from `prototype/BodyFig.html`: the build follows weight, body fat, muscle and sex, and the face,
 * chest and legs are shaded like the mockup. Used on the onboarding screen and the profile hero.
 */
export function BodyFig({ kg = 78, fat = 18, muscle = 50, sex, angle = 0, heat: heatKind = 'none', outline = false, tone = 'violet', width = '100%', height = '100%', accessibilityLabel, testID }: Props) {
  const F = (sex ?? '').toLowerCase().startsWith('f');
  const m = clamp(muscle / 100);
  const f = clamp((fat - 8) / 27);
  const w = clamp((kg - 50) / 70);
  const S = 40 + 11 * m + 5 * w - (F ? 7 : 0);
  const C = 33 + 6 * m + 8 * f + 4 * w - (F ? 3 : 0);
  const W = 22 + 13 * f + 6 * w - (F ? 3 : 0);
  const H = 29 + 9 * f + 4 * w + (F ? 8 : 0);
  const T = 15 + 5 * m + 6 * f + 2 * w + (F ? 2 : 0);
  const K = 9 + 3.5 * m + 3 * f;
  const A = 8 + 5 * m + 4 * f;
  const a = 6.5 + 3 * m + 2 * f;
  const N = 9 + 3 * m - (F ? 2 : 0);

  const torso = P(
    'M', 100 - N, 64, 'C', 100 - N, 76, 100 - S + 8, 74, 100 - S, 86, 'C', 100 - S - 3, 98, 100 - C, 104, 100 - C, 120,
    'C', 100 - C, 142, 100 - W, 150, 100 - W, 170, 'C', 100 - W, 184, 100 - H, 190, 100 - H, 206, 'L', 100 - H + 3, 222, 'L', 100 + H - 3, 222, 'L', 100 + H, 206,
    'C', 100 + H, 190, 100 + W, 184, 100 + W, 170, 'C', 100 + W, 150, 100 + C, 142, 100 + C, 120, 'C', 100 + C, 104, 100 + S + 3, 98, 100 + S, 86,
    'C', 100 + S - 8, 74, 100 + N, 76, 100 + N, 64, 'Z',
  );
  const xL = 100 - Math.max(T + 1, H / 2 + 1);
  const xR = 200 - xL;
  const leg = (x: number, s: 1 | -1) =>
    P(
      'M', x - s * T, 204, 'C', x - s * (T + 2), 250, x - s * T * 0.7, 276, x - s * T * 0.7, 292, 'C', x - s * (K + 2), 312, x - s * (K + 1), 332, x - s * 7, 374,
      'L', x + s * 7, 374, 'C', x + s * K * 0.85, 332, x + s * K, 312, x + s * T * 0.62, 292, 'C', x + s * T * 0.62, 262, x + s * T * 0.8, 232, x + s * T, 206, 'Z',
    );
  const sx = 100 - S - 1;
  const ex = sx - 7 - 4 * w - 3 * f;
  const wx = ex - 3 - 3 * f;
  const armL1 = P('M', sx, 94, 'L', ex, 158);
  const armL2 = P('M', ex, 158, 'L', wx, 218);
  const armR1 = P('M', 200 - sx, 94, 'L', 200 - ex, 158);
  const armR2 = P('M', 200 - ex, 158, 'L', 200 - wx, 218);

  const ang = (((angle % 360) + 360) % 360) * (Math.PI / 180);
  const cs = Math.cos(ang);
  const sn = Math.sin(ang);
  const k = 0.36 + 0.64 * Math.abs(cs);
  const front = cs >= 0;
  const dx = -6 - 6 * sn;
  const [lit, mid, shade] = bodyFig.tones[tone];
  const heat: { d: string; c: string }[] = [];
  if (front && (heatKind === 'push' || heatKind === 'all')) {
    heat.push({ d: ell(100 - C * 0.46, 114, C * 0.44, 15), c: bodyFig.hot }, { d: ell(100 + C * 0.46, 114, C * 0.44, 15), c: bodyFig.hot });
    heat.push({ d: ell(100 - S + 2, 92, 9 + 3 * m, 9), c: bodyFig.warm }, { d: ell(100 + S - 2, 92, 9 + 3 * m, 9), c: bodyFig.warm });
  }
  if (!front && (heatKind === 'push' || heatKind === 'all')) {
    heat.push({ d: ell(100 - S + 2, 92, 9 + 3 * m, 9), c: bodyFig.warm }, { d: ell(100 + S - 2, 92, 9 + 3 * m, 9), c: bodyFig.warm });
  }
  if (heatKind === 'legs' || heatKind === 'all') {
    if (front) heat.push({ d: ell(xL, 244, T * 0.72, 30), c: bodyFig.hot }, { d: ell(xR, 244, T * 0.72, 30), c: bodyFig.hot });
    else {
      heat.push({ d: ell(100 - H * 0.48, 210, H * 0.46, 15), c: bodyFig.hot }, { d: ell(100 + H * 0.48, 210, H * 0.46, 15), c: bodyFig.hot });
      heat.push({ d: ell(xL, 322, K * 0.75, 18), c: bodyFig.warm }, { d: ell(xR, 322, K * 0.75, 18), c: bodyFig.warm });
    }
  }
  const lines = front
    ? P('M', 100 - C * 0.86, 128, 'Q', 100 - C * 0.4, 136, 100, 126, 'Q', 100 + C * 0.4, 136, 100 + C * 0.86, 128, 'M', 100, 140, 'L', 100, 188, 'M', 100 - W * 0.62, 152, 'L', 100 + W * 0.62, 152, 'M', 100 - W * 0.58, 168, 'L', 100 + W * 0.58, 168, 'M', xL + T * 0.15, 222, 'L', xL - T * 0.1, 272, 'M', xR - T * 0.15, 222, 'L', xR + T * 0.1, 272)
    : P('M', 100, 76, 'L', 100, 196, 'M', 100 - S * 0.55, 98, 'Q', 100 - S * 0.3, 122, 100 - 8, 132, 'M', 100 + S * 0.55, 98, 'Q', 100 + S * 0.3, 122, 100 + 8, 132, 'M', 100 - H * 0.9, 214, 'Q', 100 - H * 0.45, 228, 100, 214, 'Q', 100 + H * 0.45, 228, 100 + H * 0.9, 214);
  const turn = `translate(100 0) scale(${k.toFixed(3)} 1) translate(-100 0)`;
  const litT = `translate(${r(dx)} 0) translate(100 0) scale(0.9 1) translate(-100 0)`;
  const limbShift = `translate(${r(dx * 0.45)} 0)`;
  const label = accessibilityLabel ?? `${outline ? 'Goal outline' : 'Body model'}, ${kg} kg, ${fat}% body fat, ${front ? 'front' : 'back'} view`;

  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={width} height={height} viewBox="0 0 200 400" aria-hidden={false}>
        {!outline ? (
          <>
            <Ellipse cx={100} cy={392} rx={r(30 + 40 * k)} ry={8} fill={bodyFig.ink} opacity={0.1} />
            <G transform={turn}>
              <Path d={armL1} fill="none" stroke={shade} strokeWidth={2 * A} strokeLinecap="round" />
              <Path d={armL2} fill="none" stroke={shade} strokeWidth={2 * a} strokeLinecap="round" />
              <Path d={armL1} fill="none" stroke={lit} strokeWidth={2 * A * 0.66} strokeLinecap="round" transform={limbShift} />
              <Path d={armL2} fill="none" stroke={lit} strokeWidth={2 * a * 0.62} strokeLinecap="round" transform={limbShift} />
              <Circle cx={wx} cy={226} r={a + 1.5} fill={mid} />
              <Path d={armR1} fill="none" stroke={shade} strokeWidth={2 * A} strokeLinecap="round" />
              <Path d={armR2} fill="none" stroke={shade} strokeWidth={2 * a} strokeLinecap="round" />
              <Path d={armR1} fill="none" stroke={lit} strokeWidth={2 * A * 0.66} strokeLinecap="round" transform={limbShift} />
              <Path d={armR2} fill="none" stroke={lit} strokeWidth={2 * a * 0.62} strokeLinecap="round" transform={limbShift} />
              <Circle cx={200 - wx} cy={226} r={a + 1.5} fill={mid} />
              <Path d={leg(xL, 1)} fill={shade} />
              <Path d={leg(xR, -1)} fill={shade} />
              <Path d={leg(xL, 1)} fill={lit} transform={litT} />
              <Path d={leg(xR, -1)} fill={lit} transform={litT} />
              <Ellipse cx={xL - 2} cy={384} rx={13} ry={7} fill={shade} />
              <Ellipse cx={xR + 2} cy={384} rx={13} ry={7} fill={shade} />
              <Path d={torso} fill={shade} />
              <Path d={torso} fill={lit} transform={litT} />
              <Ellipse cx={100 - C * 0.45 + dx * 0.6} cy={112} rx={C * 0.32} ry={24} fill={bodyFig.highlight} opacity={0.55} />
              <Ellipse cx={xL - T * 0.35 + dx * 0.5} cy={246} rx={6} ry={26} fill={bodyFig.highlight} opacity={0.5} />
              <Ellipse cx={xR - T * 0.35 + dx * 0.5} cy={246} rx={6} ry={26} fill={bodyFig.highlight} opacity={0.5} />
              {heat.map((h, i) => <Path key={i} d={h.d} fill={h.c} opacity={0.92} />)}
              <Path d={lines} fill="none" stroke={shade} strokeWidth={3} strokeLinecap="round" opacity={0.35 + (1 - f) * 0.45} />
              <Rect x={100 - N} y={56} width={2 * N} height={22} rx={8} fill={mid} />
              <Ellipse cx={100} cy={36} rx={22} ry={26} fill={shade} />
              <Ellipse cx={100 + dx * 0.4} cy={35} rx={19} ry={24} fill={lit} />
              {front ? (
                <>
                  <Circle cx={92} cy={34} r={2.8} fill={bodyFig.ink} />
                  <Circle cx={108} cy={34} r={2.8} fill={bodyFig.ink} />
                  <Path d="M93 45 q7 5 14 0" fill="none" stroke={bodyFig.ink} strokeWidth={2.6} strokeLinecap="round" />
                </>
              ) : null}
            </G>
          </>
        ) : (
          <G transform={turn} fill="none" stroke={bodyFig.outline} strokeWidth={3} strokeDasharray="7 6" strokeLinejoin="round">
            <Path d={torso} />
            <Path d={leg(xL, 1)} />
            <Path d={leg(xR, -1)} />
            <Path d={`${armL1} ${armL2.replace('M', 'L')}`} />
            <Path d={`${armR1} ${armR2.replace('M', 'L')}`} />
            <Ellipse cx={100} cy={36} rx={22} ry={26} />
          </G>
        )}
      </Svg>
    </View>
  );
}
