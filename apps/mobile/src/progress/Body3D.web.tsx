import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MANNEQUIN, MUSCLE_MESHES, dashes, topDeveloped } from '@gymapp/shared';
import { heatPaint } from './heat';
import type { Body3DProps } from './body3dTypes';

export const HAS_3D = true;

const DEFAULT_Z = 3.2;
/** Seconds before the muscles start to fill in after the figure has risen into place, and the gap between muscles. */
const FILL_DELAY = 0.55;
const FILL_STAGGER = 0.035;
/** The entrance is over (the test hook flips) after this many seconds. */
const ENTRANCE_DONE = 2.2;
const MIN_Z = 1.7;
const MAX_Z = 4.4;
const IDLE_SPEED = 0.35; // radians per second, until the first touch
const SPIN_SPEED = 2.6; // radians per second of the "Spin 360°" button
const TURN_STEP = Math.PI / 4;
/** Average frames per second below which the 3D view gives way to the flat map (after a short warm-up). */
const MIN_FPS = 20;
const WARMUP_FRAMES = 90;

interface RotationState {
  angle: number;
  target: number;
  zoom: number;
  zoomTarget: number;
  /** Radians per second after a flick; it fades out (inertia). */
  velocity: number;
  dragging: boolean;
  interacted: boolean;
  /** Radians left of a full spin. */
  spin: number;
}

/** A tap on a muscle waits this long for a second click: a double-click resets the view instead of opening a sheet. */
const TAP_DELAY_MS = 280;
let pendingTap: ReturnType<typeof setTimeout> | null = null;
function cancelPendingTap() {
  if (pendingTap !== null) clearTimeout(pendingTap);
  pendingTap = null;
}

/** Drag to turn, pinch or wheel to zoom, double-click to reset; slow idle turn until the first touch. */
function Rig({ state, command, onSlow, onSpinEnd, dom }: { onSpinEnd?: () => void; state: React.MutableRefObject<RotationState>; command: Body3DProps['command']; onSlow: () => void; dom: React.MutableRefObject<HTMLDivElement | null> }) {
  const { gl, camera } = useThree();
  const frames = useRef({ n: 0, t: 0, slow: false });
  // The listeners below are attached once; they reach the latest callback through this.
  const spinEnd = useRef(onSpinEnd);
  spinEnd.current = onSpinEnd;

  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const s = state.current;
    let last = { x: 0, t: 0 };
    const down = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      s.interacted = true;
      // A touch stops a spin, and the button has to know.
      if (s.spin > 0) spinEnd.current?.();
      s.spin = 0;
      s.dragging = true;
      s.velocity = 0;
      last = { x: e.clientX, t: performance.now() };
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
        const now = performance.now();
        const dtMs = Math.max(1, now - last.t);
        s.velocity = (e.clientX - last.x) * 0.01 / (dtMs / 1000);
        last = { x: e.clientX, t: now };
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) s.zoomTarget = Math.min(MAX_Z, Math.max(MIN_Z, s.zoomTarget * (pinch / d)));
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinch = 0;
      if (pointers.size === 0) {
        s.dragging = false;
        // A pause before letting go is not a flick.
        if (performance.now() - last.t > 200) s.velocity = 0;
        s.velocity = Math.max(-6, Math.min(6, s.velocity));
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      s.interacted = true;
      s.zoomTarget = Math.min(MAX_Z, Math.max(MIN_Z, s.zoomTarget * (1 + e.deltaY * 0.001)));
    };
    const dbl = () => {
      cancelPendingTap();
      s.interacted = true;
      s.velocity = 0;
      s.target = Math.round(s.angle / (Math.PI * 2)) * Math.PI * 2;
      s.zoomTarget = DEFAULT_Z;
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
    s.velocity = 0;
    const spinning = s.spin > 0;
    s.spin = 0;
    if (command.kind === 'spin') {
      if (!spinning) s.spin = Math.PI * 2;
      s.target = s.angle;
    } else if (command.kind === 'left' || command.kind === 'right') {
      s.target = s.angle + (command.kind === 'left' ? -TURN_STEP : TURN_STEP);
    } else if (command.kind === 'reset') {
      s.target = turns * Math.PI * 2;
      s.zoomTarget = DEFAULT_Z;
    } else {
      const base = turns * Math.PI * 2;
      const want = command.kind === 'front' ? base : base + Math.PI;
      s.target = Math.abs(want - s.angle) <= Math.PI ? want : want + (want > s.angle ? -Math.PI * 2 : Math.PI * 2);
    }
  }, [command, state]);

  useFrame(({ clock }, dt) => {
    const s = state.current;
    if (s.spin > 0) {
      const step = Math.min(s.spin, SPIN_SPEED * dt);
      s.spin -= step;
      s.angle += step;
      s.target = s.angle;
      if (s.spin <= 0) onSpinEnd?.();
    } else if (!s.interacted) {
      s.angle += IDLE_SPEED * dt;
      s.target = s.angle;
    } else if (!s.dragging && Math.abs(s.velocity) > 0.01) {
      // Inertia: a flick keeps turning and slows down smoothly.
      s.angle += s.velocity * dt;
      s.target = s.angle;
      s.velocity *= Math.exp(-3.2 * dt);
    } else if (!s.dragging && Math.abs(s.target - s.angle) > 0.001) {
      s.angle += (s.target - s.angle) * Math.min(1, dt * 7);
    }
    // The zoom eases to where it was asked to go (a spring-like settle, not a jump).
    s.zoom += (s.zoomTarget - s.zoom) * Math.min(1, dt * 9);
    camera.position.set(0, 0.95, s.zoom);
    camera.lookAt(0, 0.9, 0);
    if (dom.current) {
      dom.current.setAttribute('data-angle', s.angle.toFixed(2));
      if (clock.elapsedTime > ENTRANCE_DONE) dom.current.setAttribute('data-ready', 'true');
    }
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

/** One muscle: fills in from the base colour to its heat colour (staggered from the head down), glows with its score, dims when another one is selected. */
function Muscle({ mesh, sx, index, props, state, pulse }: { mesh: (typeof MUSCLE_MESHES)[number]; sx: number; index: number; props: Body3DProps; state: React.MutableRefObject<RotationState>; pulse: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const shown = useRef(0);
  const target = props.scores.get(mesh.muscle) ?? 0;
  const selected = props.selected === mesh.muscle;
  const dimmed = props.selected !== null && !selected;
  const scratch = useMemo(() => ({ color: new THREE.Color(), emissive: new THREE.Color(), base: new THREE.Color(props.muscleBase), glow: new THREE.Color(props.highlight) }), [props.muscleBase, props.highlight]);
  const dirty = useRef(true);
  useEffect(() => {
    dirty.current = true;
  }, [target, selected, dimmed, props.heat, props.muscleBase]);
  useFrame(({ clock }, dt) => {
    const mat = ref.current?.material as THREE.MeshPhysicalMaterial | undefined;
    if (!mat) return;
    const goal = clock.elapsedTime < FILL_DELAY + index * FILL_STAGGER ? 0 : target;
    const moving = Math.abs(goal - shown.current) > 0.002;
    if (!moving && !dirty.current && !pulse) return;
    shown.current = moving ? shown.current + (goal - shown.current) * Math.min(1, dt * 3.2) : goal;
    dirty.current = moving;
    const v = shown.current;
    // A smooth ramp: the colour moves along the heat ramp with the score and glows more as it goes up.
    if (v > 0.01) scratch.color.set(heatPaint(v, props.heat).fill);
    else scratch.color.copy(scratch.base);
    scratch.emissive.copy(scratch.color);
    let glow = v > 0.01 ? 0.12 + 0.75 * v : 0;
    if (selected) {
      scratch.emissive.lerp(scratch.glow, 0.45);
      glow = 0.7;
    }
    if (dimmed) {
      scratch.color.lerp(scratch.base, 0.55);
      glow *= 0.35;
    }
    mat.color.copy(scratch.color);
    mat.emissive.copy(scratch.emissive);
    // The top three muscles breathe: a slow, gentle pulse of their glow once they have filled in.
    if (pulse && !moving) glow *= 1 + 0.22 * Math.sin(clock.elapsedTime * 2.1 + index * 0.7);
    mat.emissiveIntensity = glow;
  });
  const k = selected ? 1.14 : 1;
  return (
    <mesh
      ref={ref}
      name={mesh.muscle}
      position={[mesh.pos[0] * sx, mesh.pos[1], mesh.pos[2]]}
      scale={[mesh.radii[0] * k, mesh.radii[1] * k, mesh.radii[2] * k]}
      onClick={(e) => {
        // A drag that ends on a muscle is not a tap.
        if (e.delta > 4) return;
        e.stopPropagation();
        state.current.interacted = true;
        // Wait a moment: a second click (double-click) cancels this and resets the view instead.
        cancelPendingTap();
        pendingTap = setTimeout(() => {
          pendingTap = null;
          props.onSelect(mesh.muscle);
        }, TAP_DELAY_MS);
      }}
    >
      <sphereGeometry args={[1, 28, 20]} />
      <meshPhysicalMaterial color={props.muscleBase} roughness={0.42} metalness={0.05} clearcoat={0.5} clearcoatRoughness={0.35} sheen={0.4} />
    </mesh>
  );
}

function Figure({ props, state }: { props: Body3DProps; state: React.MutableRefObject<RotationState> }) {
  const group = useRef<THREE.Group>(null);
  const figure = useMemo(() => new THREE.Color(props.figure), [props.figure]);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    g.rotation.y = state.current.angle;
    // The entrance: the figure rises and settles into place.
    const t = Math.min(1, clock.elapsedTime / 0.7);
    const ease = 1 - Math.pow(1 - t, 3);
    g.position.y = -0.18 * (1 - ease);
    const sc = 0.94 + 0.06 * ease;
    g.scale.set(sc, sc, sc);
  });
  const body = (key: string, pos: readonly [number, number, number], geometry: React.ReactNode, scale?: readonly [number, number, number]) => (
    <mesh key={key} position={[...pos]} scale={scale ? [...scale] : undefined}>
      {geometry}
      <meshPhysicalMaterial color={figure} roughness={0.7} metalness={0.05} clearcoat={0.25} clearcoatRoughness={0.6} />
    </mesh>
  );
  const M = MANNEQUIN;
  const side = (key: string, p: { pos: readonly [number, number, number]; radius: number; length: number }) => [1, -1].map((sx) => body(`${key}${sx}`, [p.pos[0] * sx, p.pos[1], p.pos[2]], <capsuleGeometry args={[p.radius, p.length, 10, 24]} />));
  let index = 0;
  const { shape } = props;
  const top = useMemo(() => topDeveloped(props.scores), [props.scores]);
  // Upper body (shoulders, chest, arms) and lower body (hips, legs) scale in width separately, so sex and build change the silhouette, not just its size.
  const isUpper = (m: (typeof MUSCLE_MESHES)[number]) => m.pos[1] >= 1 && m.muscle !== 'gluteus_medius';
  const muscles = [...MUSCLE_MESHES].sort((a, b) => b.pos[1] - a.pos[1]);
  const renderMuscles = (upper: boolean) =>
    muscles.filter((m) => isUpper(m) === upper).flatMap((m) => (m.mirror ? [1, -1] : [1]).map((sx) => <Muscle key={`${m.muscle}${sx}`} mesh={m} sx={sx} index={index++} props={props} state={state} pulse={top.has(m.muscle)} />));
  return (
    <group ref={group}>
      <group scale={[1, shape.height, 1]}>
        <group scale={[shape.upper, 1, shape.depth]}>
          {body('head', M.head.pos, <sphereGeometry args={[M.head.radius, 32, 24]} />)}
          {body('neck', M.neck.pos, <cylinderGeometry args={[M.neck.radius, M.neck.radius, M.neck.length, 16]} />)}
          {body('torso', M.torso.pos, <capsuleGeometry args={[M.torso.radius, M.torso.length, 12, 28]} />, M.torso.scale)}
          {side('arm', M.upperArm)}
          {side('forearm', M.forearm)}
          {renderMuscles(true)}
          {/* The back: the spine and the two shoulder blades, so a turned body reads as a back. */}
          <mesh position={[0, 1.2, -0.152]}>
            <capsuleGeometry args={[0.008, 0.42, 4, 8]} />
            <meshBasicMaterial color={props.lines} />
          </mesh>
          {[1, -1].map((sx) => (
            <mesh key={`blade${sx}`} position={[0.085 * sx, 1.34, -0.14]} rotation={[0, 0, 0.5 * sx]} scale={[1, 1, 0.3]}>
              <torusGeometry args={[0.05, 0.007, 8, 24, Math.PI]} />
              <meshBasicMaterial color={props.lines} />
            </mesh>
          ))}
        </group>
        <group scale={[shape.lower, 1, shape.depth]}>
          {body('pelvis', M.pelvis.pos, <sphereGeometry args={[M.pelvis.radius, 28, 20]} />, M.pelvis.scale)}
          {side('thigh', M.thigh)}
          {side('calf', M.calf)}
          {renderMuscles(false)}
        </group>
      </group>
    </group>
  );
}

/**
 * The goal as a dashed outline. It stays facing the camera and narrows as the body turns side on, drawn over the figure.
 */
function GoalOutline({ lines, color, state }: { lines: NonNullable<Body3DProps['outline']>; color: string; state: React.MutableRefObject<RotationState> }) {
  const group = useRef<THREE.Group>(null);
  const parts = useMemo(() => lines.flatMap((line) => dashes(line)), [lines]);
  useFrame(() => {
    if (group.current) group.current.scale.x = 0.36 + 0.64 * Math.abs(Math.cos(state.current.angle));
  });
  return (
    <group ref={group}>
      {parts.map((d, i) => (
        <mesh key={i} position={[d.x, d.y, 0]} rotation={[0, 0, d.angle]} renderOrder={2}>
          <planeGeometry args={[d.length, 0.014]} />
          <meshBasicMaterial color={color} depthTest={false} transparent toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Lets the screen ask for the current view as an image (for "Share my progress"): renders once, then reads the canvas. */
function Capture({ target }: { target: NonNullable<Body3DProps['captureRef']> }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    target.current = () => {
      try {
        gl.render(scene, camera);
        return gl.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    };
    return () => {
      target.current = null;
    };
  }, [gl, scene, camera, target]);
  return null;
}

/** A soft glow on the floor under the figure. */
function FloorGlow({ color }: { color: string }) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    // Fade out from the middle by stacking rings of falling opacity (white, tinted later by the material colour).
    g.fillStyle = 'white';
    for (let r = 64; r > 0; r -= 2) {
      g.globalAlpha = 0.9 * (1 - r / 64) ** 2 * 0.3;
      g.beginPath();
      g.arc(64, 64, r, 0, Math.PI * 2);
      g.fill();
    }
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
      <planeGeometry args={[1.6, 1.6]} />
      <meshBasicMaterial map={texture} color={color} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
}

/** The 3D body (web): R3F canvas with the mannequin, coloured by development. Loaded lazily by `BodyHero`. */
export default function Body3D(props: Body3DProps) {
  const state = useRef<RotationState>({ angle: 0.5, target: 0.5, zoom: DEFAULT_Z, zoomTarget: DEFAULT_Z, velocity: 0, dragging: false, interacted: false, spin: 0 });
  const dom = useRef<HTMLDivElement | null>(null);
  return (
    <div
      ref={dom}
      data-testid="body-3d"
      data-goal={props.outline ? 'true' : 'false'}
      data-angle="0.50"
      data-height={props.shape.height.toFixed(3)}
      data-upper={props.shape.upper.toFixed(3)}
      data-lower={props.shape.lower.toFixed(3)}
      style={{ width: '100%', height: props.height, background: `radial-gradient(ellipse at 50% 62%, ${props.glow} 0%, ${props.background} 72%)`, borderRadius: 12, overflow: 'hidden', position: 'relative' }}
      aria-hidden
    >
      <Canvas dpr={[1, 2]} camera={{ fov: 35, position: [0, 0.95, DEFAULT_Z] }} gl={{ antialias: true, powerPreference: 'low-power' }}>
        {/* Three-point light plus a soft sky/ground fill: the muscles read as volumes, not flat shapes. */}
        <hemisphereLight args={[props.highlight, props.figure, 0.85]} />
        <directionalLight position={[2.2, 3, 3]} intensity={1.5} />
        <directionalLight position={[-2.5, 1.2, 2]} intensity={0.55} />
        <directionalLight position={[0, 2.2, -3.2]} intensity={1.1} color={props.glow} />
        <Rig state={state} command={props.command} onSlow={props.onSlow} onSpinEnd={props.onSpinEnd} dom={dom} />
        {props.outline ? <GoalOutline lines={props.outline} color={props.outlineColor} state={state} /> : null}
        <FloorGlow color={props.glow} />
        {props.captureRef ? <Capture target={props.captureRef} /> : null}
        <Figure props={props} state={state} />
      </Canvas>
    </div>
  );
}
