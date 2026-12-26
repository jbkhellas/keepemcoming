import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { AppDataProvider } from '@/components/app-data';
import { useTheme } from '@/components/theme';
import { migrate } from '@/lib/db';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  const theme = useTheme();
  return (
    <SQLiteProvider databaseName="keepemcoming.db" onInit={migrate}>
      <AppDataProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
        <StatusBar style="auto" />
      </AppDataProvider>
    </SQLiteProvider>
  );
}
