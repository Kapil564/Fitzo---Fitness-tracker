import { SQLiteProvider } from 'expo-sqlite';
import { Component, Suspense, type ErrorInfo, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/src/components/ThemedText';
import { useTheme } from '@/src/theme';

import { runMigrations } from './migrations';
import { DATABASE_NAME } from './schema';

/**
 * Opens the local database, runs migrations, and only then renders `children`.
 * Shows a themed loading state while initialising and a readable error screen
 * (instead of crashing) if the database cannot be opened or migrated.
 */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  return (
    <DatabaseErrorBoundary>
      <Suspense fallback={<DatabaseLoading />}>
        <SQLiteProvider databaseName={DATABASE_NAME} onInit={runMigrations} useSuspense>
          {children}
        </SQLiteProvider>
      </Suspense>
    </DatabaseErrorBoundary>
  );
}

function DatabaseLoading() {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={[styles.center, { backgroundColor: colors.background, padding: spacing.xl }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your data">
      <ActivityIndicator size="large" color={colors.primary} />
      <ThemedText variant="muted" style={{ marginTop: spacing.md }}>
        Loading your data…
      </ThemedText>
    </View>
  );
}

function DatabaseErrorView({ error }: { error: Error }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={[styles.center, { backgroundColor: colors.background, padding: spacing.xl }]}
      accessibilityRole="alert">
      <ThemedText variant="title" style={styles.text}>
        Something went wrong
      </ThemedText>
      <ThemedText style={[styles.text, { marginTop: spacing.md }]}>
        Your data could not be loaded. Please close and reopen the app. Your saved data has not been
        deleted.
      </ThemedText>
      <ThemedText variant="muted" style={[styles.text, { marginTop: spacing.lg }]} selectable>
        {`Details: ${error.message || String(error)}`}
      </ThemedText>
    </View>
  );
}

interface BoundaryState {
  error: Error | null;
}

class DatabaseErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('[db] Failed to initialise the database', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <DatabaseErrorView error={this.state.error} />;
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
});
