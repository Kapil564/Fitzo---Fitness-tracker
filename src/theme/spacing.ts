export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
} as const;

/** Minimum touch target size (dp) for accessibility. */
export const minTouchTarget = 44;

export type Spacing = typeof spacing;
