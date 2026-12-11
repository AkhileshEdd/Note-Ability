import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NotesProvider } from '../store/NotesProvider';
import { useTheme } from '../theme';

export default function RootLayout() {
  const t = useTheme();
  return (
    <SafeAreaProvider>
      <NotesProvider>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: t.bg },
            headerTintColor: t.text,
            headerTitleStyle: { fontWeight: '700' },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: t.bg },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Note-Ability' }} />
          <Stack.Screen name="note/[id]" options={{ title: '' }} />
          <Stack.Screen name="review" options={{ title: 'Resurface' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings & backup' }} />
        </Stack>
      </NotesProvider>
    </SafeAreaProvider>
  );
}
