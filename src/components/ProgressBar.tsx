import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/src/theme';

export interface ProgressBarProps {
  /** Fraction complete, 0..1 (values outside are clamped; NaN counts as 0). */
  progress: number;
  /** What this bar measures, e.g. "Steps, 4,500 of 8,000". */
  accessibilityLabel: string;
  /** Optional spoken value, e.g. "26 of 35 points". Defaults to a percentage. */
  valueText?: string;
  /** Fill colour. Defaults to the theme primary. */
  color?: string;
  /** Bar height in dp. Default 8. */
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export function clampProgress(progress: number): number {
  if (!Number.isFinite(progress)) return 0;
  return Math.min(1, Math.max(0, progress));
}

/** Accessible horizontal progress bar. */
export function ProgressBar({
  progress,
  accessibilityLabel,
  valueText,
  color,
  height = 8,
  style,
}: ProgressBarProps) {
  const { colors } = useTheme();
  const p = clampProgress(progress);
  const percent = Math.round(p * 100);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: valueText ?? `${percent}%` }}
      style={[
        styles.track,
        { height, borderRadius: height / 2, backgroundColor: colors.border },
        style,
      ]}>
      <View
        style={{
          width: `${percent}%`,
          height,
          borderRadius: height / 2,
          backgroundColor: color ?? colors.primary,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
});
