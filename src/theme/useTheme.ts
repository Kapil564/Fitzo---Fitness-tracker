import { useColorScheme } from 'react-native';

import { colors, type ColorScheme, type ThemeColors } from './colors';
import { radius, spacing } from './spacing';

export interface Theme {
  scheme: ColorScheme;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
}

export function useTheme(): Theme {
  const scheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: colors[scheme], spacing, radius };
}
