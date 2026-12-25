export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  /** Text and icons drawn on a `primary` fill (filled buttons, selected chips). */
  onPrimary: string;
  border: string;
  success: string;
  warning: string;
  danger: string;
}

/**
 * Light and dark palettes. Text tokens (text, textMuted, primary, success, warning,
 * danger) and onPrimary-on-primary meet WCAG AA (≥ 4.5:1) against both background
 * and surface; see src/theme/__tests__/contrast.test.ts.
 */
export const colors: Record<ColorScheme, ThemeColors> = {
  light: {
    background: '#F6F7F9',
    surface: '#FFFFFF',
    text: '#11181C',
    textMuted: '#5F6B76',
    primary: '#2563EB',
    onPrimary: '#FFFFFF',
    border: '#DDE1E6',
    success: '#187A4D',
    warning: '#9A5B00',
    danger: '#C62828',
  },
  dark: {
    background: '#0E1116',
    surface: '#181C23',
    text: '#ECEDEE',
    textMuted: '#9BA6B1',
    primary: '#6F9BFF',
    onPrimary: '#0E1116',
    border: '#2A303A',
    success: '#4CC38A',
    warning: '#F0B354',
    danger: '#FF6B6B',
  },
};
