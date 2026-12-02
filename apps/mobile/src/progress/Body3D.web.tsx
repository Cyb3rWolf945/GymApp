import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MANNEQUIN, MUSCLE_MESHES } from '@gymapp/shared';
import { heatPaint } from './MuscleMap';
import type { Body3DProps } from './body3dTypes';

export const HAS_3D = true;

const DEFAULT_Z = 3.2;
const MIN_Z = 1.7;
const MAX_Z = 4.4;
const IDLE_SPEED = 0.35; // radians per second, until the first touch
/** Average frames per second below which the 3D view gives way to the flat map (after a short warm-up). */
const MIN_FPS = 20;
const WARMUP_FRAMES = 90;

interface RotationState {
  angle: number;
  target: number;
  zoom: number;
  interacted: boolean;
}

/** A tap on a muscle waits this long for a second click: a double-click resets the view instead of opening a sheet. */
const TAP_DELAY_MS = 280;
let pendingTap: ReturnType<typeof setTimeout> | null = null;
function cancelPendingTap() {
  if (pendingTap !== null) clearTimeout(pendingTap);
  pendingTap = null;
}

/** Drag to turn, pinch or wheel to zoom, double-click to reset; slow idle turn until the first touch. */
function Rig({ state, command, onSlow, dom }: { state: React.MutableRefObject<RotationState>; command: Body3DProps['command']; onSlow: () => void; dom: React.MutableRefObject<HTMLDivElement | null> }) {
  const { gl, camera } = useThree();
  const frames = useRef({ n: 0, t: 0, slow: false });

  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const s = state.current;
    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      s.interacted = true;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        s.angle += dx * 0.01;
        s.target = s.angle;
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) s.zoom = Math.min(MAX_Z, Math.max(MIN_Z, s.zoom * (pinch / d)));
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinch = 0;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      s.interacted = true;
      s.zoom = Math.min(MAX_Z, Math.max(MIN_Z, s.zoom * (1 + e.deltaY * 0.001)));
    };
    const dbl = () => {
      cancelPendingTap();
      s.interacted = true;
      s.target = Math.round(s.angle / (Math.PI * 2)) * Math.PI * 2;
      s.zoom = DEFAULT_Z;
    };
    el.style.touchAction = 'pan-y'; // a vertical swipe still scrolls the page; a horizontal drag turns the body
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('dblclick', dbl);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('dblclick', dbl);
    };
  }, [gl, state]);

  // Front, Back and Reset buttons: turn to the nearest front (0) or back (pi) and keep the turns the person made.
  useEffect(() => {
    if (!command) return;
    const s = state.current;
    s.interacted = true;
    const turns = Math.round(s.angle / (Math.PI * 2));
    if (command.kind === 'reset') {
      s.target = turns * Math.PI * 2;
      s.zoom = DEFAULT_Z;
    } else {
      const base = turns * Math.PI * 2;
      const want = command.kind === 'front' ? base : base + Math.PI;
      s.target = Math.abs(want - s.angle) <= Math.PI ? want : want + (want > s.angle ? -Math.PI * 2 : Math.PI * 2);
    }
  }, [command, state]);

  useFrame((_, dt) => {
    const s = state.current;
    if (!s.interacted) {
      s.angle += IDLE_SPEED * dt;
      s.target = s.angle;
    } else if (Math.abs(s.target - s.angle) > 0.001) {
      s.angle += (s.target - s.angle) * Math.min(1, dt * 8);
    }
    camera.position.set(0, 0.95, s.zoom);
    camera.lookAt(0, 0.9, 0);
    if (dom.current) dom.current.setAttribute('data-angle', s.angle.toFixed(2));
    // A scene that cannot keep up gives way to the flat map.
    const f = frames.current;
    f.n += 1;
    f.t += dt;
    if (f.n === WARMUP_FRAMES && !f.slow && f.n / f.t < MIN_FPS) {
      f.slow = true;
      onSlow();
    }
  });
  return null;
}

function Figure({ props, state }: { props: Body3DProps; state: React.MutableRefObject<RotationState> }) {
  const group = useRef<THREE.Group>(null);
  const figure = useMemo(() => new THREE.Color(props.figure), [props.figure]);
  useFrame(() => {
    if (group.current) group.current.rotation.y = state.current.angle;
  });
  const colourOf = (id: string, selected: boolean) => {
    const score = props.scores.get(id as never) ?? 0;
    const base = score > 0 ? heatPaint(score, props.heat).fill : props.muscleBase;
    const color = new THREE.Color(base);
    const emissive = selected ? new THREE.Color(props.highlight) : color.clone();
    return { color, emissive, emissiveIntensity: selected ? 0.5 : score * 0.35 };
  };
  const body = (key: string, pos: readonly [number, number, number], geometry: React.ReactNode, scale?: readonly [number, number, number]) => (
    <mesh key={key} position={[...pos]} scale={scale ? [...scale] : undefined}>
      {geometry}
      <meshStandardMaterial color={figure} roughness={0.9} />
    </mesh>
  );
  const M = MANNEQUIN;
  const side = (key: string, p: { pos: readonly [number, number, number]; radius: number; length: number }) => [1, -1].map((sx) => body(`${key}${sx}`, [p.pos[0] * sx, p.pos[1], p.pos[2]], <capsuleGeometry args={[p.radius, p.length, 6, 14]} />));
  return (
    <group ref={group}>
      {body('head', M.head.pos, <sphereGeometry args={[M.head.radius, 24, 16]} />)}
      {body('neck', M.neck.pos, <cylinderGeometry args={[M.neck.radius, M.neck.radius, M.neck.length, 12]} />)}
      {body('torso', M.torso.pos, <capsuleGeometry args={[M.torso.radius, M.torso.length, 8, 18]} />, M.torso.scale)}
      {body('pelvis', M.pelvis.pos, <sphereGeometry args={[M.pelvis.radius, 20, 14]} />, M.pelvis.scale)}
      {side('arm', M.upperArm)}
      {side('forearm', M.forearm)}
      {side('thigh', M.thigh)}
      {side('calf', M.calf)}
      {MUSCLE_MESHES.flatMap((m) =>
        (m.mirror ? [1, -1] : [1]).map((sx) => {
          const selected = props.selected === m.muscle;
          const c = colourOf(m.muscle, selected);
          const k = selected ? 1.12 : 1;
          return (
            <mesh
              key={`${m.muscle}${sx}`}
              name={m.muscle}
              position={[m.pos[0] * sx, m.pos[1], m.pos[2]]}
              scale={[m.radii[0] * k, m.radii[1] * k, m.radii[2] * k]}
              onClick={(e) => {
                // A drag that ends on a muscle is not a tap.
                if (e.delta > 4) return;
                e.stopPropagation();
                state.current.interacted = true;
                // Wait a moment: a second click (double-click) cancels this and resets the view.
                cancelPendingTap();
                pendingTap = setTimeout(() => {
                  pendingTap = null;
                  props.onSelect(m.muscle);
                }, TAP_DELAY_MS);
              }}
            >
              <sphereGeometry args={[1, 20, 14]} />
              <meshStandardMaterial color={c.color} emissive={c.emissive} emissiveIntensity={c.emissiveIntensity} roughness={0.55} />
            </mesh>
          );
        }),
      )}
    </group>
  );
}

/** The 3D body (web): R3F canvas with the mannequin, coloured by development. Loaded lazily by `BodyHero`. */
export default function Body3D(props: Body3DProps) {
  const state = useRef<RotationState>({ angle: 0.5, target: 0.5, zoom: DEFAULT_Z, interacted: false });
  const dom = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={dom} data-testid="body-3d" data-angle="0.50" style={{ width: '100%', height: props.height, background: props.background, borderRadius: 12, overflow: 'hidden' }} aria-hidden>
      <Canvas dpr={[1, 2]} camera={{ fov: 35, position: [0, 0.95, DEFAULT_Z] }} gl={{ antialias: true, powerPreference: 'low-power' }}>
        <ambientLight intensity={1.3} />
        <directionalLight position={[2, 3, 3]} intensity={1.1} />
        <directionalLight position={[-2, 1, -3]} intensity={0.5} />
        <Rig state={state} command={props.command} onSlow={props.onSlow} dom={dom} />
        <Figure props={props} state={state} />
      </Canvas>
    </div>
  );
}
