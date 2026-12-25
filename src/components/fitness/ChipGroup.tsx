import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { minTouchTarget, useTheme } from '@/src/theme';

export interface ChipOption<T> {
  label: string;
  value: T;
  accessibilityLabel?: string;
}

export interface ChipGroupProps<T> {
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Accessible radio-group chip selector with 44pt minimum touch targets. */
export function ChipGroup<T>({
  options,
  value,
  onChange,
  disabled = false,
  accessibilityLabel,
  style,
}: ChipGroupProps<T>) {
  const { colors, spacing, radius } = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.group, { gap: spacing.sm }, style]}>
      {options.map((option) => {
        const selected = Object.is(option.value, value);

        return (
          <Pressable
            key={String(option.value)}
            onPress={() => {
              if (!disabled) {
                onChange(option.value);
              }
            }}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected, disabled }}
            style={({ pressed }) => [
              styles.chip,
              {
                minHeight: minTouchTarget,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                borderRadius: radius.lg,
                backgroundColor: selected ? colors.primary : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
                opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
              },
            ]}>
            <Text
              style={[
                styles.label,
                { color: selected ? colors.onPrimary : colors.text },
              ]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
});
