import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/src/components/ThemedText';
import { formatSteps, progressRatio } from '@/src/logic/progress';
import { useTheme } from '@/src/theme';

export interface StepGoalRingProps {
  /** Today's recorded step count. */
  steps: number;
  /** Daily step goal target. */
  goal: number;
  /** Diameter of the circular ring in dp. Defaults to 200. */
  size?: number;
  /** Stroke thickness of the ring in dp. Defaults to 16. */
  strokeWidth?: number;
  /** Optional custom accessibility label override. */
  accessibilityLabel?: string;
}

/** Accessible circular SVG progress ring displaying today's step count against the daily goal. */
export function StepGoalRing({
  steps,
  goal,
  size = 200,
  strokeWidth = 16,
  accessibilityLabel,
}: StepGoalRingProps) {
  const { colors, spacing } = useTheme();

  const safeSteps = Number.isFinite(steps) && steps > 0 ? Math.round(steps) : 0;
  const safeGoal = Number.isFinite(goal) && goal > 0 ? Math.round(goal) : 0;
  const ratio = progressRatio(safeSteps, safeGoal);
  const percent = Math.round(ratio * 100);
  const goalReached = safeGoal > 0 && safeSteps >= safeGoal;

  const center = size / 2;
  const radius = Math.max(1, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);
  const activeColor = goalReached ? colors.success : colors.primary;

  const valueText = `${formatSteps(safeSteps)} of ${formatSteps(safeGoal)} steps (${percent}%)`;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? 'Daily step goal progress'}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: valueText }}
      style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {ratio > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={activeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>

      <View
        pointerEvents="none"
        style={[styles.centerOverlay, { paddingHorizontal: spacing.lg }]}>
        <ThemedText
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.stepCount, { color: colors.text }]}>
          {formatSteps(safeSteps)}
        </ThemedText>
        <ThemedText variant="muted" numberOfLines={1} style={styles.goalSubtitle}>
          {`of ${formatSteps(safeGoal)} steps`}
        </ThemedText>
        {goalReached ? (
          <ThemedText
            variant="muted"
            style={[styles.goalBadge, { color: colors.success, marginTop: spacing.xs }]}>
            Goal reached
          </ThemedText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCount: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  goalSubtitle: {
    textAlign: 'center',
  },
  goalBadge: {
    fontSize: 12,
    fontWeight: '600',
  },
});
