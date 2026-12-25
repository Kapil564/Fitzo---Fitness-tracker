import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { ThemedText } from '@/src/components/ThemedText';
import { useTheme } from '@/src/theme';

export interface CardProps extends ViewProps {
  children?: ReactNode;
  /** Optional heading rendered at the top of the card. */
  title?: string;
  style?: StyleProp<ViewStyle>;
}

/** Themed surface with border, rounded corners and padding. */
export function Card({ children, title, style, ...rest }: CardProps) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.lg,
          gap: spacing.sm,
        },
        style,
      ]}
      {...rest}>
      {title ? (
        <ThemedText variant="subtitle" accessibilityRole="header">
          {title}
        </ThemedText>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth },
});
