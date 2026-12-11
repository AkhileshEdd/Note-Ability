import { useColorScheme } from 'react-native';

export type Theme = {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  danger: string;
  timer: string;
  timerSoft: string;
  date: string;
  dateSoft: string;
};

const light: Theme = {
  dark: false,
  bg: '#FBF8F3',
  surface: '#FFFFFF',
  surfaceAlt: '#F2EDE4',
  border: '#E6DFD3',
  text: '#1F1B16',
  textMuted: '#6E665B',
  accent: '#C2551F',
  accentText: '#FFFFFF',
  accentSoft: '#FBE6D9',
  danger: '#B3261E',
  timer: '#8A4B00',
  timerSoft: '#FFEACC',
  date: '#1F5FA8',
  dateSoft: '#DCEAFB',
};

const dark: Theme = {
  dark: true,
  bg: '#16130F',
  surface: '#221E19',
  surfaceAlt: '#2C2721',
  border: '#3A342C',
  text: '#F1ECE4',
  textMuted: '#A99F92',
  accent: '#F08A4B',
  accentText: '#1F1B16',
  accentSoft: '#4A2C1A',
  danger: '#F2B8B5',
  timer: '#FFCC80',
  timerSoft: '#4A3410',
  date: '#9CC4F5',
  dateSoft: '#1D3350',
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
