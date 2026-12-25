import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { minTouchTarget, useTheme } from '@/src/theme';

export type ButtonVariant = 'primary' | 'secondary';

export interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  /** 'primary' = filled, 'secondary' = outlined. Default 'primary'. */
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner and blocks presses. */
  loading?: boolean;
  /** Defaults to `label`. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Accessible button (min 44pt tall) with disabled and loading states. */
export function PrimaryButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  accessibilityHint,
  style,
  testID,
}: PrimaryButtonProps) {
  const { colors, spacing, radius } = useTheme();
  const inactive = disabled || loading;
  const filled = variant === 'primary';
  const fg = filled ? colors.onPrimary : colors.primary;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: minTouchTarget,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderRadius: radius.sm,
          backgroundColor: filled ? colors.primary : 'transparent',
          borderColor: colors.primary,
          gap: spacing.sm,
          opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}>
      {loading ? <ActivityIndicator size="small" color={fg} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  label: { fontSize: 16, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
});
