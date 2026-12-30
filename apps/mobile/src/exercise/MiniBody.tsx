import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { type BodyRegion, muscleLabel, type MuscleRoles, paintedRegions } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';

/** A small flat body (front) with the muscles this exercise works painted in: main in coral, helpers in sun. */
export function MiniBody({ roles }: { roles: MuscleRoles }) {
  const { colors } = useTheme();
  const painted = paintedRegions(roles);
  const fill = (r: BodyRegion) => (painted.get(r) === 'main' ? colors.coral : painted.get(r) === 'helps' ? colors.sun : colors.track);
  const names = (ids: readonly string[]) => ids.map(muscleLabel).join(', ');
  return (
    <Svg width={110} height={230} viewBox="0 0 100 230" accessibilityRole="image" aria-label={en.exercise.bodyLabel(names(roles.primary), names(roles.secondary))}>
      <Circle cx={50} cy={20} r={13} fill={colors.track} />
      <Rect x={44} y={32} width={12} height={10} fill={fill('neck')} />
      <Path d="M24 44 Q50 36 76 44 L72 62 L28 62 Z" fill={fill('upperBack')} />
      <Path d="M31 48 Q50 43 69 48 L65 70 Q50 76 35 70 Z" fill={fill('chest')} />
      <Rect x={34} y={74} width={32} height={30} rx={8} fill={fill('core')} />
      <Rect x={31} y={102} width={38} height={10} rx={5} fill={fill('lowerBack')} />
      <Rect x={29} y={112} width={42} height={16} rx={8} fill={fill('glutes')} />
      <Circle cx={24} cy={51} r={8} fill={fill('shoulders')} />
      <Circle cx={76} cy={51} r={8} fill={fill('shoulders')} />
      <Rect x={13} y={60} width={13} height={32} rx={6} fill={fill('arms')} />
      <Rect x={74} y={60} width={13} height={32} rx={6} fill={fill('arms')} />
      <Rect x={11} y={95} width={12} height={32} rx={6} fill={fill('forearms')} />
      <Rect x={77} y={95} width={12} height={32} rx={6} fill={fill('forearms')} />
      <Rect x={29} y={130} width={19} height={48} rx={9} fill={fill('thighs')} />
      <Rect x={52} y={130} width={19} height={48} rx={9} fill={fill('thighs')} />
      <Rect x={31} y={181} width={15} height={42} rx={7} fill={fill('calves')} />
      <Rect x={54} y={181} width={15} height={42} rx={7} fill={fill('calves')} />
    </Svg>
  );
}
