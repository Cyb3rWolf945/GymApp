// Design tokens. Dark first; light is supported. Pure data: no React imports, so it is unit-testable.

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
  /** The brand fill: buttons, selected fills, progress. Neon lime in both themes. Never used as text on a surface. */
  accent: string;
  /** Text/icon colour on top of `accent`. */
  onAccent: string;
  /** The brand colour as text, links and icons on a surface: the same lime in dark, a deep green in light (so it reads on white). */
  accentText: string;
  /** A tinted background for selected and hover states, with `accentBorder` as its outline. */
  accentSubtle: string;
  accentBorder: string;
  /** The soft halo under the main button: the brand colour, translucent. */
  accentGlow: string;
  /** Secondary accent (electric violet): charts, highlights and decoration next to the brand colour, never a second "primary". */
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
  dark: {
    background: '#0F1117',
    surface: '#181B25',
    surfaceAlt: '#212535',
    border: '#343A4F',
    divider: '#272B3B',
    text: '#F2F4FA',
    muted: '#A9AFC4',
    accent: '#BFF24A',
    onAccent: '#0F1117',
    accentText: '#BFF24A',
    accentSubtle: '#2C3529',
    accentBorder: '#BFF24A',
    accentGlow: 'rgba(191,242,74,0.2)',
    accent2: '#A79BF5',
    onAccent2: '#0F1117',
    danger: '#F58A8A',
    onDanger: '#0F1117',
    success: '#58D68D',
    onSuccess: '#0F1117',
    warning: '#F5B861',
    onWarning: '#0F1117',
    info: '#82B8F5',
    onInfo: '#0F1117',
    focusRing: '#BFF24A',
    overlay: 'rgba(0,0,0,0.6)',
    skeleton: { base: '#212535', highlight: '#2E3347' },
    shadow: { color: '#000000', sm: 0.3, md: 0.4, lg: 0.5 },
    groupedBackground: '#0F1117',
    secondaryGroupedBackground: '#181B25',
    separator: 'rgba(235,238,250,0.16)',
    label: '#F2F4FA',
    secondaryLabel: '#A9AFC4',
    tertiaryLabel: '#868CA3',
    tint: '#BFF24A',
    systemRed: '#F58A8A',
    systemGreen: '#58D68D',
    systemOrange: '#F5B861',
    chart: ['#BFF24A', '#A79BF5', '#62DDB4', '#F5B861', '#F58A8A'],
    // The accent over the body tone at growing opacity, then a warm amber top band (a hue step, not a brightness step).
    heat: ['#2A2E3E', '#6F8C3E', '#8FB843', '#B0DC4A', '#F59A52'],
    gradient: {
      brand: ['#BFF24A', '#62DDB4'],
      card: ['#1E212C', '#181B25'],
      glow: ['rgba(167,155,245,0.2)', 'rgba(15,17,23,0)'],
    },
  },
  light: {
    background: '#EBEEF4',
    surface: '#FFFFFF',
    surfaceAlt: '#F5F7FB',
    border: '#7B8195',
    divider: '#E0E4EC',
    text: '#12151F',
    muted: '#515769',
    accent: '#BDF03F',
    onAccent: '#0B0D14',
    accentText: '#3F6212',
    accentSubtle: '#EEF9D0',
    accentBorder: '#5E8F0A',
    accentGlow: 'rgba(189,240,63,0.4)',
    accent2: '#6552E0',
    onAccent2: '#FFFFFF',
    danger: '#B91C1C',
    onDanger: '#FFFFFF',
    success: '#166534',
    onSuccess: '#FFFFFF',
    warning: '#92400E',
    onWarning: '#FFFFFF',
    info: '#1D4ED8',
    onInfo: '#FFFFFF',
    focusRing: '#3F6212',
    overlay: 'rgba(0,0,0,0.4)',
    skeleton: { base: '#E4E8F0', highlight: '#F5F7FB' },
    shadow: { color: '#0B0D14', sm: 0.08, md: 0.12, lg: 0.18 },
    groupedBackground: '#EBEEF4',
    secondaryGroupedBackground: '#FFFFFF',
    separator: 'rgba(60,64,80,0.22)',
    label: '#12151F',
    secondaryLabel: '#515769',
    tertiaryLabel: '#6B7183',
    tint: '#3F6212',
    systemRed: '#B91C1C',
    systemGreen: '#166534',
    systemOrange: '#92400E',
    chart: ['#4D7C0F', '#6552E0', '#0F766E', '#B45309', '#B91C1C'],
    heat: ['#DCE0E9', '#C9E586', '#A4D12F', '#5F9A14', '#C2410C'],
    gradient: {
      brand: ['#BDF03F', '#62DDB4'],
      card: ['#FFFFFF', '#F8F9FC'],
      glow: ['rgba(101,82,224,0.1)', 'rgba(238,241,246,0)'],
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

/** Corner radii like iOS: 10 (small controls), 12 (cards and fields), 16 (sheets and large cards), 24 (hero) and the pill. */
export const radius = { sm: 10, md: 12, lg: 16, xl: 24, pill: 999 } as const;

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
    thin: { background: 'rgba(24,27,37,0.56)', blur: 12, intensity: 40 },
    regular: { background: 'rgba(24,27,37,0.78)', blur: 20, intensity: 60 },
    thick: { background: 'rgba(24,27,37,0.9)', blur: 30, intensity: 80 },
  },
  light: {
    thin: { background: 'rgba(255,255,255,0.58)', blur: 12, intensity: 40 },
    regular: { background: 'rgba(255,255,255,0.78)', blur: 20, intensity: 60 },
    thick: { background: 'rgba(255,255,255,0.9)', blur: 30, intensity: 80 },
  },
};

/**
 * Typefaces. iOS uses the system font (San Francisco, through `System`) with real font weights. Android and the web use Inter, one
 * file per weight (custom fonts need a family name per weight, so there is no `fontWeight` there), with the same sizes, line heights,
 * weights and tracking. Space Grotesk stays only for the share image and the tab labels (see `docs/DESIGN_TOKENS.md`). Fonts are
 * loaded once at the root (`app/_layout.tsx`).
 */
export const fonts = {
  displayBold: 'SpaceGrotesk_700Bold',
  displaySemiBold: 'SpaceGrotesk_600SemiBold',
  uiRegular: 'Inter_400Regular',
  uiMedium: 'Inter_500Medium',
  uiSemiBold: 'Inter_600SemiBold',
  uiBold: 'Inter_700Bold',
} as const;

export type PlatformOS = 'ios' | 'android' | 'web';
export type FontWeight = '400' | '500' | '600' | '700';

/** The iOS text styles (Human Interface Guidelines, default Dynamic Type size): size, line height, weight and tracking. */
export const TEXT_STYLES = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.37 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: 0.36 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: 0.35 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: 0.38 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.41 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400', letterSpacing: -0.41 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', letterSpacing: -0.32 },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.24 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.08 },
  caption1: { fontSize: 12, lineHeight: 16, fontWeight: '400', letterSpacing: 0 },
  caption2: { fontSize: 11, lineHeight: 13, fontWeight: '400', letterSpacing: 0.07 },
} as const satisfies Record<string, { fontSize: number; lineHeight: number; fontWeight: FontWeight; letterSpacing: number }>;
export type TextStyleName = keyof typeof TEXT_STYLES;

/** The names screens already use, mapped onto the iOS styles (so every existing screen picks up the iOS scale). */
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

const INTER_BY_WEIGHT: Record<FontWeight, string> = { '400': fonts.uiRegular, '500': fonts.uiMedium, '600': fonts.uiSemiBold, '700': fonts.uiBold };

/** Every text style for a platform: the system font with a `fontWeight` on iOS, Inter by weight everywhere else. */
export function typographyFor(os: PlatformOS): Typography {
  const make = (name: TextStyleName): TextStyleToken => {
    const { fontSize, lineHeight, fontWeight, letterSpacing } = TEXT_STYLES[name];
    return os === 'ios' ? { fontWeight, fontSize, lineHeight, letterSpacing } : { fontFamily: INTER_BY_WEIGHT[fontWeight], fontSize, lineHeight, letterSpacing };
  };
  const out = {} as Typography;
  for (const name of Object.keys(TEXT_STYLES) as TextStyleName[]) out[name] = make(name);
  for (const [legacy, name] of Object.entries(LEGACY_TEXT_STYLES)) out[legacy as keyof typeof LEGACY_TEXT_STYLES] = make(name);
  return out;
}

/** The web/Android scale (Inter), for code that has no platform at hand (tests, the share image). */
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
