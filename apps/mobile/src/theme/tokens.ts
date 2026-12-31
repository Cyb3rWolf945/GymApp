// Design tokens (docs/DESIGN.md §2, "playful coach"). Light first; dark is a full theme. Pure data: no React imports, so it is unit-testable.

export type Scheme = 'dark' | 'light';

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  /** Outlines of controls (inputs, chips, toggles): at least 3:1 against the page and the cards (WCAG 1.4.11). */
  border: string;
  /** Non-interactive separators (list rows, section rules): lighter than `border`. */
  divider: string;
  text: string;
  muted: string;
  /** The brand lime: the fill of the one main action of a screen (and progress). Never used as text on a light surface. */
  accent: string;
  /** Text/icon colour on top of `accent`. */
  onAccent: string;
  /** The colour of text, links and icons that stand out on a surface: deep violet in light, lime in dark. */
  accentText: string;
  /** A tinted background for selected and hover states, with `accentBorder` as its outline. */
  accentSubtle: string;
  accentBorder: string;
  /** The soft halo under the main button: the brand colour, translucent. */
  accentGlow: string;
  /** Violet as text: the coach, headers and protein. Never a second "primary" fill. */
  accent2: string;
  /** Text/icon colour on top of `accent2`. */
  onAccent2: string;
  danger: string;
  onDanger: string;
  success: string;
  onSuccess: string;
  warning: string;
  onWarning: string;
  info: string;
  onInfo: string;
  /** Keyboard focus outline: at least 3:1 against the page and the cards. */
  focusRing: string;
  overlay: string;
  /** Loading skeletons: the resting block and the highlight that sweeps over it. */
  skeleton: { base: string; highlight: string };
  /** Shadow colour, and its opacity per elevation level (cards and sheets). */
  shadow: { color: string; sm: number; md: number; lg: number };
  // ---- Playful coach roles (docs/DESIGN.md §2). `page`, `card`, `ink` are the backgrounds and text above under the design's names.
  page: string;
  card: string;
  /** The solid drop under cards, rows and secondary buttons (no blur). */
  cardShadow: string;
  ink: string;
  /** Empty bars and segments. */
  track: string;
  lime: string;
  limeShadow: string;
  /** The pale fill of a completed set row on the workout screen. */
  limeTint: string;
  violet: string;
  violetDeep: string;
  violetTint: string;
  violetShadow: string;
  /** Violet-coloured text on a violet tint or on the page. */
  violetText: string;
  /** The Today header: its violet, the circle drawn on it and the round buttons on it. Text on it is `onViolet`. */
  head: string;
  headCircle: string;
  /** A deeper decorative circle on the violet welcome backdrop (dark keeps `violetDeep`). */
  headCircleDeep: string;
  headButton: string;
  /** The week strip on the header: a planned day's outline, a missed day's fill and the number on today's white dot. */
  /** The 10 segments of the effort meter, easy (lime) to all out (coral). */
  effort: readonly string[];
  headPlanned: string;
  /** The flat violet shading of the body model: the bare figure, its untrained muscles and the lines of the back. */
  bodyFigure: string;
  bodyMuscle: string;
  bodyLines: string;
  headMissed: string;
  onHeadToday: string;
  /** Text and icons on `violet` and `violetDeep`, and on the `…Strong` shades. */
  onViolet: string;
  coral: string;
  coralDeep: string;
  coralTint: string;
  /** The shade of coral (or sky) that white text can sit on: never put white on `coral` or `sky` themselves. */
  coralStrong: string;
  teal: string;
  tealDeep: string;
  tealTint: string;
  onTeal: string;
  /** Text on `tealTint`, and the drop under a teal button. */
  onTealTint: string;
  tealShadow: string;
  /** The drop under a teal-tinted tile. */
  tealTileShadow: string;
  /** The drop under a coral-tinted tile. */
  coralTileShadow: string;
  /** The drop under a sky-tinted tile and the navy text under a lime banner. */
  skyShadow: string;
  onLimeSub: string;
  sky: string;
  skyDeep: string;
  skyTint: string;
  skyStrong: string;
  sun: string;
  sunDeep: string;
  sunTint: string;
  sunShadow: string;
  onSun: string;
  coralShadow: string;
  /** Dark spotlight banner (e.g. "Your win today" card). */
  spotlight: string;
  onSpotlight: string;
  spotlightMuted: string;
  /** The camera stage of the photo scanner: always dark, in both themes. */
  cameraStage: string;
  cameraStagePlate: string;
  cameraStageInk: string;
  cameraStageShade: string;
  cameraStageDotGlow: string;
  /** Label text on `coralTint` (the kcal tile): readable in both themes. */
  onCoralTint: string;
  /** Missed-day states. */
  missed: { border: string; tile: string; title: string; stripe: string };
  // ---- iOS-style roles (#334). Named like iOS system colours so screens can be written the iOS way. They point at the same
  // neutrals as the roles above, so adopting them never changes a colour by itself.
  /** The page behind grouped lists (iOS "grouped background"). */
  groupedBackground: string;
  /** Rows and cards on a grouped page (iOS "secondary grouped background"). */
  secondaryGroupedBackground: string;
  /** Hairline between rows: translucent, so it works on any surface. Draw it `hairlineWidth` thick. */
  separator: string;
  /** Text levels: primary, secondary and tertiary (placeholders, disabled hints). */
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  /** The app tint (Fuelift's accent as text and icon colour): links, bar buttons, selected tab. 4.5:1 on every surface. */
  tint: string;
  /** iOS system red, green and orange for states: errors, success, warnings. */
  systemRed: string;
  systemGreen: string;
  systemOrange: string;
  /** Five series colours for charts, each at least 3:1 on a card. The first is the brand. */
  chart: readonly [string, string, string, string, string];
  /** The body map ramp, from "not trained" to "very high volume". Ordered by brightness (so it reads in greyscale). */
  heat: readonly [string, string, string, string, string];
  /** Two-stop gradients (top-left to bottom-right unless noted). Decoration only: text never sits on a gradient edge. */
  gradient: {
    /** Progress fills and highlights: brand colour to mint. */
    brand: readonly [string, string];
    /** A raised card: a hair lighter at the top. */
    card: readonly [string, string];
    /** The glow behind a screen header (top to bottom): the secondary accent fading into the page. */
    glow: readonly [string, string];
  };
}

export const palettes: Record<Scheme, Palette> = {
  light: {
    background: '#F5F3FF',
    surface: '#FFFFFF',
    surfaceAlt: '#EFECFF',
    border: '#7E79A3',
    divider: '#E3DEF7',
    text: '#1D1A33',
    muted: '#5E5A78',
    accent: '#C6F432',
    onAccent: '#1D1A33',
    accentText: '#4B32C9',
    accentSubtle: '#ECE8FF',
    accentBorder: '#6A4DF4',
    accentGlow: 'rgba(198,244,50,0.4)',
    accent2: '#5A3EE6',
    onAccent2: '#FFFFFF',
    danger: '#B91C1C',
    onDanger: '#FFFFFF',
    success: '#0B7560',
    onSuccess: '#FFFFFF',
    warning: '#8A5300',
    onWarning: '#FFFFFF',
    info: '#1A5FB4',
    onInfo: '#FFFFFF',
    focusRing: '#4B32C9',
    overlay: 'rgba(0,0,0,0.4)',
    skeleton: { base: '#E6E1FA', highlight: '#F5F3FF' },
    shadow: { color: '#1D1A33', sm: 0.08, md: 0.12, lg: 0.18 },
    page: '#F5F3FF',
    card: '#FFFFFF',
    cardShadow: '#E6E1FA',
    ink: '#1D1A33',
    track: '#E3DEF7',
    lime: '#C6F432',
    limeShadow: '#8FBF12',
    limeTint: '#F2FBD6',
    violet: '#6A4DF4',
    violetDeep: '#4B32C9',
    onViolet: '#FFFFFF',
    coral: '#FF7A59',
    coralDeep: '#D9532F',
    coralStrong: '#C2410C',
    teal: '#17B897',
    sky: '#3B9BFF',
    skyDeep: '#1F6FD1',
    skyStrong: '#1F5FA8',
    sun: '#FFB830',
    sunDeep: '#D68E00',
    violetTint: '#ECE8FF',
    violetShadow: '#D3CBFA',
    violetText: '#4B32C9',
    head: '#6A4DF4',
    headCircle: '#7B60FF',
    headCircleDeep: '#5B3FE6',
    headButton: 'rgba(255,255,255,0.18)',
    effort: ['#C6F432', '#C6F432', '#C6F432', '#E3EF3A', '#FFD84D', '#FFB830', '#FF9C59', '#FF7A59', '#F25C3B', '#D9532F'],
    bodyFigure: '#A090EE',
    bodyMuscle: '#C7BCF7',
    bodyLines: '#4B32C9',
    headPlanned: '#B8A8FF',
    headMissed: '#2A1C70',
    onHeadToday: '#4B32C9',
    coralTint: '#FFE9E2',
    tealDeep: '#0E8E74',
    tealTint: '#DDF7EF',
    onTeal: '#0B2E27',
    onTealTint: '#0B2E27',
    tealShadow: '#9FE3D1',
    tealTileShadow: '#B9EDDF',
    coralTileShadow: '#FFD3C7',
    skyShadow: '#C3DFFF',
    onLimeSub: '#3A4A0A',
    skyTint: '#E2F0FF',
    sunTint: '#FFF2D6',
    sunShadow: '#FFD98A',
    onSun: '#8A5300',
    coralShadow: '#FFC9BD',
    spotlight: '#1D1A33',
    onSpotlight: '#FFFFFF',
    spotlightMuted: '#CFC9EA',
    cameraStage: '#1D1A33',
    cameraStagePlate: '#2A2650',
    cameraStageInk: '#FFFFFF',
    cameraStageShade: '#000000',
    cameraStageDotGlow: 'rgba(198,244,50,0.35)',
    onCoralTint: '#8A2E12',
    missed: { border: '#FFC9BD', tile: '#FFE1DC', title: '#9A1F14', stripe: '#FF9C80' },
    groupedBackground: '#F5F3FF',
    secondaryGroupedBackground: '#FFFFFF',
    separator: 'rgba(29,26,51,0.14)',
    label: '#1D1A33',
    secondaryLabel: '#5E5A78',
    tertiaryLabel: '#6F6B8A',
    tint: '#4B32C9',
    systemRed: '#B91C1C',
    systemGreen: '#0B7560',
    systemOrange: '#8A5300',
    chart: ['#4B32C9', '#D9532F', '#0E8E74', '#1F6FD1', '#B45309'],
    heat: ['#E3DEF7', '#C9BEFA', '#9F8BF6', '#6A4DF4', '#9A3412'],
    gradient: {
      brand: ['#C6F432', '#62DDB4'],
      card: ['#FFFFFF', '#FFFFFF'],
      glow: ['rgba(106,77,244,0.1)', 'rgba(245,243,255,0)'],
    },
  },
  dark: {
    background: '#141226',
    surface: '#221F3A',
    surfaceAlt: '#2C2850',
    border: '#4A4570',
    divider: '#34304F',
    text: '#F3F1FF',
    muted: '#B9B4D6',
    accent: '#C6F432',
    onAccent: '#1D1A33',
    accentText: '#C6F432',
    accentSubtle: '#332B6B',
    accentBorder: '#C6F432',
    accentGlow: 'rgba(198,244,50,0.2)',
    accent2: '#B4A7F2',
    onAccent2: '#141226',
    danger: '#F58A8A',
    onDanger: '#141226',
    success: '#58D6A8',
    onSuccess: '#141226',
    warning: '#FFB830',
    onWarning: '#141226',
    info: '#82B8F5',
    onInfo: '#141226',
    focusRing: '#C6F432',
    overlay: 'rgba(0,0,0,0.6)',
    skeleton: { base: '#2C2850', highlight: '#34304F' },
    shadow: { color: '#000000', sm: 0.3, md: 0.4, lg: 0.5 },
    page: '#141226',
    card: '#221F3A',
    cardShadow: '#0B0A18',
    ink: '#F3F1FF',
    track: '#34304F',
    lime: '#C6F432',
    limeShadow: '#8FBF12',
    limeTint: '#243318',
    violet: '#6A4DF4',
    violetDeep: '#4B32C9',
    onViolet: '#FFFFFF',
    coral: '#FF7A59',
    coralDeep: '#D9532F',
    coralStrong: '#C2410C',
    teal: '#17B897',
    sky: '#3B9BFF',
    skyDeep: '#1F6FD1',
    skyStrong: '#1F5FA8',
    sun: '#FFB830',
    sunDeep: '#D68E00',
    violetTint: '#332B6B',
    violetShadow: '#0B0A18',
    violetText: '#D6CEFF',
    head: '#2A2160',
    headCircle: '#33287A',
    headCircleDeep: '#4B32C9',
    headButton: 'rgba(255,255,255,0.14)',
    effort: ['#C6F432', '#C6F432', '#C6F432', '#E3EF3A', '#FFD84D', '#FFB830', '#FF9C59', '#FF7A59', '#F25C3B', '#D9532F'],
    bodyFigure: '#5A5488',
    bodyMuscle: '#7E76B4',
    bodyLines: '#D6CEFF',
    headPlanned: '#B8A8FF',
    headMissed: '#2A1C70',
    onHeadToday: '#2A2160',
    coralTint: '#4A2A24',
    tealDeep: '#0F5C4C',
    tealTint: '#163D36',
    onTeal: '#0B2E27',
    onTealTint: '#DDF7EF',
    tealShadow: '#0B2A24',
    tealTileShadow: '#0B2A24',
    coralTileShadow: '#7A2E24',
    skyShadow: '#0B0A18',
    onLimeSub: '#3A4A0A',
    skyTint: '#1E3550',
    sunTint: '#43331A',
    sunShadow: '#2A2010',
    onSun: '#FFD27A',
    coralShadow: '#7A2E24',
    spotlight: '#2C2850',
    onSpotlight: '#F3F1FF',
    spotlightMuted: '#B9B4D6',
    cameraStage: '#1D1A33',
    cameraStagePlate: '#2A2650',
    cameraStageInk: '#FFFFFF',
    cameraStageShade: '#000000',
    cameraStageDotGlow: 'rgba(198,244,50,0.35)',
    onCoralTint: '#FFB3A1',
    missed: { border: '#7A2E24', tile: '#3A2028', title: '#FFB3A1', stripe: '#FF9C80' },
    groupedBackground: '#141226',
    secondaryGroupedBackground: '#221F3A',
    separator: 'rgba(243,241,255,0.16)',
    label: '#F3F1FF',
    secondaryLabel: '#B9B4D6',
    tertiaryLabel: '#938EB3',
    tint: '#C6F432',
    systemRed: '#F58A8A',
    systemGreen: '#58D6A8',
    systemOrange: '#FFB830',
    chart: ['#C6F432', '#B4A7F2', '#17B897', '#FFB830', '#FF7A59'],
    // The accent over the body tone at growing opacity, then a coral top band (a hue step, not a brightness step).
    heat: ['#34304F', '#6F8C3E', '#8FB843', '#B0DC4A', '#FF7A59'],
    gradient: {
      brand: ['#C6F432', '#62DDB4'],
      card: ['#262341', '#221F3A'],
      glow: ['rgba(106,77,244,0.2)', 'rgba(20,18,38,0)'],
    },
  },
};

/**
 * Colours that are not the app's theme: the Fuelift mark and the sign-in providers' official marks. Fixed on purpose
 * (a logo does not change with the theme); this is the only place besides the palettes where colour literals live.
 */
export const brandAssets = {
  mark: { lime: '#BFF24A', mint: '#62DDB4', ink: '#0F1117', violet: '#6D5BFF', white: '#FFFFFF' },
  google: { yellow: '#FFC107', red: '#FF3D00', green: '#4CAF50', blue: '#1976D2', border: '#8E918F', surface: '#131314', label: '#E3E3E3' },
  apple: { black: '#000000', white: '#FFFFFF' },
  account: { ink: '#1D1A33', googleBorder: '#E4DFF5' },
} as const;

/** The coach mascots (docs/DESIGN.md §3). Characters, so their colours are fixed; only `dark` changes a few of them. */
/** The confetti art behind the Quick log header (docs/design/playful/prototype/QuickLog.html): fixed like the mascots. */
export const quickLogArt = { lime: '#C6F432', sky: '#8CC6FF', amber: '#FFB830', coral: '#FF9C80' } as const;

/** The flat body art (docs/design/playful/prototype/BodyFig.html): fixed character colours, like the mascots. */
export const bodyFig = {
  tones: {
    violet: ['#E6E0FF', '#C7BCF7', '#A090EE'],
    lime: ['#F4FCD9', '#DDF29A', '#B9DB4A'],
    white: ['#FFFFFF', '#EDE9FB', '#D8D1F5'],
  },
  ink: '#1D1A33',
  highlight: '#FFFFFF',
  hot: '#FF7A59',
  warm: '#FFB830',
  outline: '#8FBF12',
} as const;

export const mascotColors = {
  kett: { deep: '#4B32C9', body: '#6A4DF4', side: '#5A3FE0', belly: '#8169FF', shine: '#A797FF', glow: '#B4A7F2' },
  drop: { deep: '#1F6FD1', body: '#3B9BFF', side: '#2584EA', belly: '#66B2FF', shine: '#A9D3FF', glow: '#A9D3FF' },
  blaze: { deep: '#D9532F', body: '#FF7A59', side: '#EC6342', core: '#FFB830', glow: '#FFD28A' },
  iron: {
    deep: '#1D1A33', band: '#C6F432', bandDeep: '#8FBF12', label: '#8C88A6', glow: '#C6F432',
    light: { rim: '#2E2A4A', side: '#221E3A', ring: '#45406A', hub: '#3A3560', deep: '#1D1A33' },
    dark: { rim: '#4A4570', side: '#3A3560', ring: '#6C6696', hub: '#575282', deep: '#4A4570' },
  },
  ink: '#1D1A33',
  white: '#FFFFFF',
  cheek: '#FF9C80',
  tongue: '#FF7A59',
  tear: '#BEE3FF',
  tearEdge: '#3B9BFF',
  star: '#FFB830',
  lime: '#C6F432',
  limeEdge: '#8FBF12',
  shadow: '#1D1A33',
  shadowDark: '#000000',
} as const;

/** One-handed gym use: every tappable thing is at least this big (px). */
export const MIN_TAP_TARGET = 48;

/**
 * Spacing on an 8-pt grid (4 is the half step for tight gaps, 12 the one in-between for list rows). Everything else is a
 * multiple of 8, so layouts line up on every screen.
 */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, huge: 64 } as const;
// ---- Responsive layout. Widths in px (CSS pixels on web, dp on devices). Phones stay `compact`.
export const BREAKPOINTS = { compact: 0, medium: 600, expanded: 1024 } as const;
export type Breakpoint = keyof typeof BREAKPOINTS;

/** `compact` below 600, `medium` from 600 to 1023, `expanded` from 1024. Anything that is not a number is `compact`. */
export function breakpointFor(width: number): Breakpoint {
  if (!(width >= BREAKPOINTS.medium)) return 'compact';
  return width >= BREAKPOINTS.expanded ? 'expanded' : 'medium';
}

/** Widest the content gets: reading screens (about 720) and dashboards (about 1200). */
export const CONTENT_MAX_WIDTH = { reading: 720, dashboard: 1200 } as const;
export type ContentVariant = keyof typeof CONTENT_MAX_WIDTH;

/** Padding around screen content. `compact` is what every screen already uses, so phones look the same. */
export const SCREEN_PADDING: Record<Breakpoint, number> = { compact: spacing.xl, medium: spacing.xxl, expanded: spacing.xxxl };

/** Width of the side navigation (left rail) on `medium` and `expanded`. */
export const SIDE_NAV_WIDTH: Record<Exclude<Breakpoint, 'compact'>, number> = { medium: 176, expanded: 224 };

/** Columns of a `ResponsiveGrid` by breakpoint. */
export type GridColumns = Record<Breakpoint, number>;
export const DEFAULT_GRID_COLUMNS: GridColumns = { compact: 1, medium: 2, expanded: 3 };

export const columnsFor = (bp: Breakpoint, columns: Partial<GridColumns> = {}): number => {
  const n = { ...DEFAULT_GRID_COLUMNS, ...columns }[bp];
  return Math.max(1, Math.floor(n));
};

/** Width of one cell in a grid of `columns` with `gap` between them (px, never negative). */
export const cellWidth = (containerWidth: number, columns: number, gap: number): number =>
  Math.max(0, Math.floor((containerWidth - gap * (columns - 1)) / columns));

/**
 * Motion. Every animation uses these, so the app moves as one thing. Pure data (easings are cubic-bezier points).
 * `slide` is how far a step travels while it enters; a whole step transition stays under about 300 ms.
 */
export const motion = {
  duration: { fast: 150, base: 250, slow: 400 },
  easing: {
    /** Default for things that move on screen. */
    standard: [0.2, 0, 0, 1],
    /** Things arriving: start fast, settle gently. */
    enter: [0, 0, 0, 1],
    /** Things leaving: speed up as they go. */
    exit: [0.3, 0, 1, 1],
  },
  /** Delay between a step's title, text and options entering (ms). */
  stagger: 40,
  /** A pressed chunky element sinks into its shadow in this many ms. */
  press: 80,
  /** A pressed button shrinks to this. */
  pressScale: 0.97,
  /** Press states use a spring (not a timed ease): quick, with a slight settle. Passed to `Animated.spring`. */
  spring: { stiffness: 420, damping: 24, mass: 0.9 },
  /**
   * Springs with iOS-like damping (a slight, quick settle; damping ratio about 0.8-0.9). One name per kind of movement:
   * `sheet` (a sheet settling after a drag), `push` (a screen, a toast arriving), `selection` (a thumb or chip moving),
   * `list` (a row appearing or leaving). Passed to `Animated.spring`; `listLayout` is the same for `LayoutAnimation`.
   */
  springs: {
    sheet: { stiffness: 300, damping: 30, mass: 1 },
    push: { stiffness: 380, damping: 34, mass: 1 },
    selection: { stiffness: 520, damping: 36, mass: 0.8 },
    list: { stiffness: 340, damping: 32, mass: 1 },
  },
  /** LayoutAnimation spring for list inserts and removals (duration is the upper bound on phones). */
  listLayout: { duration: 350, springDamping: 0.85 },
  /** A pressed row (a list item) moves less than a button. */
  rowPressScale: 0.985,
  /** The "pop" a chosen chip or finished step makes. */
  popScale: 1.08,
  /** Horizontal travel of a step entering (px). */
  slide: 24,
  /** The branded splash stays at least this long (ms), so a fast load reads as a deliberate moment, not a flicker. */
  splashMinimum: 1200,
} as const;
export type MotionDuration = keyof typeof motion.duration;
export type MotionEasing = keyof typeof motion.easing;

/** Chunky corners (docs/DESIGN.md §2): 14 (small controls), 16 (buttons and fields), 22 (cards), 28 (heroes and sheets) and the pill. */
export const radius = { sm: 14, md: 16, lg: 22, xl: 28, pill: 999 } as const;

/** How tall the solid shadow under a pressable or a card is (px). Pressing moves the element down by this much. */
export const DEPTH = { small: 3, button: 4, card: 5 } as const;

/** The solid drop under a chunky element: no blur. `depth` 0 draws nothing. */
export const solidShadow = (color: string, depth: number): { boxShadow: string } => ({ boxShadow: `0px ${depth}px 0px 0px ${color}` });

/**
 * Elevation: how far a surface floats above the page. A soft shadow (`boxShadow`, the same on web and phones) instead of
 * a hard border alone. Light mode uses lighter shadows. `none` is flat.
 */
export type Elevation = 'none' | 'low' | 'mid' | 'high';
export const elevations: Record<Scheme, Record<Elevation, { boxShadow?: string }>> = {
  dark: {
    none: {},
    low: { boxShadow: '0 1px 2px rgba(0,0,0,0.4), 0 4px 12px rgba(0,0,0,0.25)' },
    mid: { boxShadow: '0 2px 4px rgba(0,0,0,0.4), 0 10px 24px rgba(0,0,0,0.35)' },
    high: { boxShadow: '0 4px 8px rgba(0,0,0,0.45), 0 20px 48px rgba(0,0,0,0.5)' },
  },
  light: {
    none: {},
    low: { boxShadow: '0 1px 2px rgba(11,13,20,0.08), 0 4px 12px rgba(11,13,20,0.08)' },
    mid: { boxShadow: '0 2px 4px rgba(11,13,20,0.1), 0 10px 24px rgba(11,13,20,0.12)' },
    high: { boxShadow: '0 4px 8px rgba(11,13,20,0.12), 0 20px 48px rgba(11,13,20,0.18)' },
  },
};

/**
 * Materials: translucent, blurred surfaces for bars and sheets (iOS "thin", "regular" and "thick" materials). `background` is the
 * tint laid over the blur (web: `backdrop-filter` of `blur` px; phones: `expo-blur` at `intensity`). The text on them is `label`
 * and `secondaryLabel`, which keep 4.5:1 on the page colours behind a material.
 */
export type MaterialThickness = 'thin' | 'regular' | 'thick';
export interface MaterialToken { background: string; blur: number; intensity: number }
export const materials: Record<Scheme, Record<MaterialThickness, MaterialToken>> = {
  dark: {
    thin: { background: 'rgba(34,31,58,0.56)', blur: 12, intensity: 40 },
    regular: { background: 'rgba(34,31,58,0.78)', blur: 20, intensity: 60 },
    thick: { background: 'rgba(34,31,58,0.9)', blur: 30, intensity: 80 },
  },
  light: {
    thin: { background: 'rgba(255,255,255,0.58)', blur: 12, intensity: 40 },
    regular: { background: 'rgba(255,255,255,0.78)', blur: 20, intensity: 60 },
    thick: { background: 'rgba(255,255,255,0.9)', blur: 30, intensity: 80 },
  },
};

/**
 * Typeface: Nunito on every platform, one file per weight (custom fonts need a family name per weight, so there is no `fontWeight`).
 * 900 is for titles and numbers, 800 for labels, 700 for body text. Loaded once at the root (`app/_layout.tsx`).
 */
export const fonts = {
  body: 'Nunito_700Bold',
  label: 'Nunito_800ExtraBold',
  title: 'Nunito_900Black',
} as const;

export type PlatformOS = 'ios' | 'android' | 'web';
export type FontWeight = '700' | '800' | '900';

/** The text styles (iOS names, playful sizes: titles 24-32, body 14-15, captions 11-12, nothing below 11). */
export const TEXT_STYLES = {
  largeTitle: { fontSize: 32, lineHeight: 39, fontWeight: '900', letterSpacing: 0 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '900', letterSpacing: 0 },
  title2: { fontSize: 26, lineHeight: 32, fontWeight: '900', letterSpacing: 0 },
  title3: { fontSize: 24, lineHeight: 30, fontWeight: '900', letterSpacing: 0 },
  headline: { fontSize: 15, lineHeight: 20, fontWeight: '800', letterSpacing: 0 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '700', letterSpacing: 0 },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '700', letterSpacing: 0 },
  subheadline: { fontSize: 14, lineHeight: 19, fontWeight: '700', letterSpacing: 0 },
  footnote: { fontSize: 12, lineHeight: 17, fontWeight: '700', letterSpacing: 0 },
  caption1: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0 },
  caption2: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0 },
} as const satisfies Record<string, { fontSize: number; lineHeight: number; fontWeight: FontWeight; letterSpacing: number }>;
export type TextStyleName = keyof typeof TEXT_STYLES;

/** The names screens already use, mapped onto the styles above. */
export const LEGACY_TEXT_STYLES = {
  display: 'largeTitle',
  title: 'title2',
  heading: 'title3',
  bodyStrong: 'headline',
  small: 'subheadline',
  caption: 'caption1',
} as const satisfies Record<string, TextStyleName>;

export type TypographyVariant = TextStyleName | keyof typeof LEGACY_TEXT_STYLES;
export interface TextStyleToken { fontFamily?: string; fontWeight?: FontWeight; fontSize: number; lineHeight: number; letterSpacing: number }
export type Typography = Record<TypographyVariant, TextStyleToken>;

const NUNITO_BY_WEIGHT: Record<FontWeight, string> = { '700': fonts.body, '800': fonts.label, '900': fonts.title };

/** Every text style for a platform: Nunito by weight everywhere (the same on iOS, Android and the web). */
export function typographyFor(os: PlatformOS): Typography {
  void os; // the same on every platform now; callers keep saying which one they draw on
  const make = (name: TextStyleName): TextStyleToken => {
    const { fontSize, lineHeight, fontWeight, letterSpacing } = TEXT_STYLES[name];
    return { fontFamily: NUNITO_BY_WEIGHT[fontWeight], fontSize, lineHeight, letterSpacing };
  };
  const out = {} as Typography;
  for (const name of Object.keys(TEXT_STYLES) as TextStyleName[]) out[name] = make(name);
  for (const [legacy, name] of Object.entries(LEGACY_TEXT_STYLES)) out[legacy as keyof typeof LEGACY_TEXT_STYLES] = make(name);
  return out;
}

/** The scale, for code that has no platform at hand (tests, the share image). */
export const typography: Typography = typographyFor('web');

/** Dynamic Type: text grows with the person's font size setting, up to this multiple (so layouts never break). */
export const MAX_FONT_SCALE = 1.6;

export interface Theme {
  scheme: Scheme;
  colors: Palette;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: Typography;
  /** Materials for this scheme (bars and sheets). */
  materials: Record<MaterialThickness, MaterialToken>;
  /** Shadows for this scheme, by elevation level. */
  elevation: Record<Elevation, { boxShadow?: string }>;
  minTapTarget: number;
}

export const createTheme = (scheme: Scheme, os: PlatformOS = 'web'): Theme => ({
  scheme,
  colors: palettes[scheme],
  spacing,
  radius,
  typography: typographyFor(os),
  materials: materials[scheme],
  elevation: elevations[scheme],
  minTapTarget: MIN_TAP_TARGET,
});

// ---- contrast (WCAG) ----
const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * A colour between `a` and `b` (`t` 0 = a, 1 = b), for hover and selected tints. Reads `#rrggbb` and `rgba(r,g,b,a)`; anything
 * else returns `a` unchanged. Pure, so it is unit-tested.
 */
export function mixColors(a: string, b: string, t: number): string {
  const parse = (c: string): [number, number, number] | null => {
    const hex = /^#([0-9a-f]{6})$/i.exec(c.trim());
    if (hex) return [parseInt(hex[1].slice(0, 2), 16), parseInt(hex[1].slice(2, 4), 16), parseInt(hex[1].slice(4, 6), 16)];
    const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(c.trim());
    return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
  };
  const x = parse(a);
  const y = parse(b);
  if (!x || !y) return a;
  const k = Math.min(1, Math.max(0, t));
  const m = (i: number) => Math.round(x[i] + (y[i] - x[i]) * k).toString(16).padStart(2, '0');
  return `#${m(0)}${m(1)}${m(2)}`;
}
