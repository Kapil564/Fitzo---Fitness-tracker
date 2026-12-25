import { StyleSheet, Text, type TextProps } from 'react-native';

import { useTheme } from '@/src/theme';

export type ThemedTextVariant = 'title' | 'subtitle' | 'body' | 'muted';

export interface ThemedTextProps extends TextProps {
  variant?: ThemedTextVariant;
}

export function ThemedText({ variant = 'body', style, ...rest }: ThemedTextProps) {
  const { colors } = useTheme();
  const color = variant === 'muted' ? colors.textMuted : colors.text;
  return (
    <Text
      accessibilityRole={variant === 'title' ? 'header' : undefined}
      style={[styles[variant], { color }, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '700' },
  subtitle: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16 },
  muted: { fontSize: 14 },
});
