import { Platform, useColorScheme, type ViewStyle } from 'react-native';

import type { NoteColor } from './lib/types';

/** Font family names, registered in the root layout with expo-font. */
export const fonts = {
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Removes the browser focus box from text fields on web; native has none. */
export const noOutline = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as object;

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export type Theme = {
  dark: boolean;
  bg: string;
  surface: string;
  elevated: string;
  fill: string;
  fillStrong: string;
  hairline: string;
  ink: string;
  inkSoft: string;
  muted: string;
  faint: string;
  accent: string;
  accentDeep: string;
  onAccent: string;
  accentWash: string;
  amber: string;
  amberWash: string;
  blue: string;
  blueWash: string;
  green: string;
  danger: string;
  /** Background of the dark "Resurface" hero card (dark in both themes). */
  hero: [string, string];
  glass: string;
  noteColors: Record<NoteColor, { bg: string; dot: string; label: string }>;
  shadow: ViewStyle;
  shadowLg: ViewStyle;
};

const shadow = (opacity: number, radiusPx: number, y: number, elevation: number): ViewStyle =>
  Platform.select<ViewStyle>({
    web: { boxShadow: `0px ${y}px ${radiusPx * 2}px rgba(20, 16, 10, ${opacity})` } as ViewStyle,
    default: {
      shadowColor: '#140F08',
      shadowOpacity: opacity,
      shadowRadius: radiusPx,
      shadowOffset: { width: 0, height: y },
      elevation,
    },
  })!;

const light: Theme = {
  dark: false,
  bg: '#F5F2EC',
  surface: '#FFFFFF',
  elevated: '#FFFFFF',
  fill: 'rgba(20,16,10,0.05)',
  fillStrong: 'rgba(20,16,10,0.09)',
  hairline: 'rgba(20,16,10,0.08)',
  ink: '#14110D',
  inkSoft: '#3A352E',
  muted: '#7A7469',
  faint: '#AAA498',
  accent: '#EC5A2C',
  accentDeep: '#C9431B',
  onAccent: '#FFFFFF',
  accentWash: 'rgba(236,90,44,0.10)',
  amber: '#B26A00',
  amberWash: 'rgba(214,138,0,0.13)',
  blue: '#2563C9',
  blueWash: 'rgba(37,99,201,0.10)',
  green: '#2F8F5B',
  danger: '#D93025',
  hero: ['#1C1915', '#2A241D'],
  glass: 'rgba(255,255,255,0.72)',
  noteColors: {
    paper: { bg: '#FFFFFF', dot: '#FFFFFF', label: 'Paper' },
    sage: { bg: '#E7EEE2', dot: '#9DBB8E', label: 'Sage' },
    sky: { bg: '#E2EBF5', dot: '#8CB1DB', label: 'Sky' },
    lilac: { bg: '#ECE5F5', dot: '#B39BD9', label: 'Lilac' },
    peach: { bg: '#F8E5DA', dot: '#EBA483', label: 'Peach' },
    butter: { bg: '#F6EED2', dot: '#DCC36A', label: 'Butter' },
  },
  shadow: shadow(0.06, 10, 4, 2),
  shadowLg: shadow(0.14, 20, 10, 8),
};

const dark: Theme = {
  dark: true,
  bg: '#0C0B0A',
  surface: '#191816',
  elevated: '#22201D',
  fill: 'rgba(255,250,240,0.06)',
  fillStrong: 'rgba(255,250,240,0.11)',
  hairline: 'rgba(255,250,240,0.09)',
  ink: '#F4F1EA',
  inkSoft: '#D9D4CA',
  muted: '#9B958A',
  faint: '#6B665D',
  accent: '#FF7043',
  accentDeep: '#F05A2A',
  onAccent: '#140C08',
  accentWash: 'rgba(255,112,67,0.14)',
  amber: '#FFB547',
  amberWash: 'rgba(255,181,71,0.13)',
  blue: '#7FB0FF',
  blueWash: 'rgba(127,176,255,0.13)',
  green: '#6FD49B',
  danger: '#FF6B5E',
  hero: ['#24201B', '#332C23'],
  glass: 'rgba(28,26,23,0.78)',
  noteColors: {
    paper: { bg: '#191816', dot: '#3A3833', label: 'Paper' },
    sage: { bg: '#1B241D', dot: '#6F9B67', label: 'Sage' },
    sky: { bg: '#18212C', dot: '#6C93C4', label: 'Sky' },
    lilac: { bg: '#231D2D', dot: '#9A82C6', label: 'Lilac' },
    peach: { bg: '#2C1F19', dot: '#D88B67', label: 'Peach' },
    butter: { bg: '#29251A', dot: '#C5AC55', label: 'Butter' },
  },
  shadow: shadow(0, 0, 0, 0),
  shadowLg: shadow(0.5, 24, 12, 10),
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Shared text styles. */
export const type = {
  display: { fontFamily: fonts.serif, fontSize: 46, lineHeight: 50, letterSpacing: -0.5 },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, letterSpacing: -0.3 },
  cardTitle: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase' as const },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
};
