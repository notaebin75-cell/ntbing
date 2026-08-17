import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/theme/tokens';

/**
 * 루트 스택.
 * §8 확정: 하단 4탭은 그룹에 진입한 이후 화면에만 노출되므로,
 * 그룹 선택(①)·그룹 참여(②)는 이 스택에 탭 없이 올린다.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '600' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="join" options={{ title: '그룹 참여' }} />
        <Stack.Screen name="g/[groupId]" options={{ headerShown: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
