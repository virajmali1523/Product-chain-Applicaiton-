import { Platform } from 'react-native';

/**
 * MoolTrace enterprise botanical traceability design tokens.
 * Strict 8px spacing scale, 16px cards, 12px controls, 999px status pills.
 */
export const Palette = {
  forest: '#1B4332',
  forestDark: '#143427',
  forestMid: '#286247',
  sage: '#52B788',
  sageSoft: '#E7F4EC',
  sageBorder: '#CFE1D4',
  canvas: '#F4F7F5',
  canvasGradientEnd: '#EAF2EC',
  paper: '#FFFFFF',
  glassFill: 'rgba(255, 255, 255, 0.82)',
  glassBorder: 'rgba(255, 255, 255, 0.65)',
  surfaceMuted: '#F8FAF9',
  surfaceTint: '#F2F8F4',
  border: '#E2E8F0',
  borderLight: '#EDF1F4',
  ink: '#1E293B',
  inkSecondary: '#455468',
  muted: '#64748B',
  mutedLight: '#94A3B8',
  amber: '#B7791F',
  amberBg: '#FFF4DC',
  amberText: '#946200',
  amberBorder: '#F1D7A4',
  red: '#B42318',
  redBg: '#FCE9E7',
  redText: '#A63B34',
  redBorder: '#F0C9C5',
  blue: '#2563A6',
  blueBg: '#E8F1FB',
  blueText: '#2B6295',
  greenBg: '#E5F4E9',
  greenText: '#287347',
  greenBorder: '#CFE7D5',
  neutralBg: '#EFF2F5',
  neutralText: '#617083',
  white: '#FFFFFF',
  scrim: 'rgba(15, 35, 25, 0.45)',
} as const;

export const Colors = {
  light: {
    text: Palette.ink,
    background: Palette.canvas,
    backgroundElement: Palette.paper,
    backgroundSelected: Palette.sageSoft,
    textSecondary: Palette.muted,
    primary: Palette.forest,
    accent: Palette.sage,
    border: Palette.border,
  },
  dark: {
    text: Palette.ink,
    background: Palette.canvas,
    backgroundElement: Palette.paper,
    backgroundSelected: Palette.sageSoft,
    textSecondary: Palette.muted,
    primary: Palette.forest,
    accent: Palette.sage,
    border: Palette.border,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', sans-serif",
    mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
});

export const Spacing = {
  half: 4,
  one: 8,
  two: 16,
  three: 24,
  four: 32,
  five: 40,
  six: 64,
} as const;

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
