import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/src/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Safe-area edges to pad. Default top/left/right (use ['left','right','bottom'] under a header). */
  edges?: Edge[];
}

/** Safe-area aware, themed, scrollable screen container. */
export function Screen({ children, edges = DEFAULT_EDGES }: ScreenProps) {
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView
      edges={edges}
      style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const DEFAULT_EDGES: Edge[] = ['top', 'left', 'right'];

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
