import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/lib/authContext';
import { colors } from '@/theme/tokens';

/**
 * 로그인 여부에 따라 라우팅을 강제하는 게이트.
 *
 * 데모 모드에서는 useAuth().status 가 항상 'signed-in' 이라 이 게이트는 사실상
 * 아무것도 하지 않는다 (Supabase 미설정 시 기존과 동일하게 동작).
 *
 * Supabase 가 설정된 경우: 세션이 없으면 어느 화면에 있든 /login 으로 보내고,
 * 반대로 로그인 화면에서 세션이 생기면 홈으로 돌려보낸다.
 */
function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') return;

    const onLoginScreen = segments[0] === 'login';
    if (status === 'signed-out' && !onLoginScreen) {
      router.replace('/login');
    } else if (status === 'signed-in' && onLoginScreen) {
      router.replace('/');
    }
  }, [status, segments, router]);

  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  return <>{children}</>;
}

/**
 * 루트 스택.
 * §8 확정: 하단 4탭은 그룹에 진입한 이후 화면에만 노출되므로,
 * 그룹 선택(①)·그룹 참여(②)는 이 스택에 탭 없이 올린다.
 */
export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AuthProvider>
        <AuthGate>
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
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="join" options={{ title: '그룹 참여' }} />
            <Stack.Screen name="account" options={{ title: '계정 · 보안' }} />
            <Stack.Screen name="g/[groupId]" options={{ headerShown: false }} />
          </Stack>
        </AuthGate>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
});
