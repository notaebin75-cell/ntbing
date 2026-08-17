import { Stack, useLocalSearchParams } from 'expo-router';

import { GroupIdProvider } from '@/lib/groupContext';
import { colors } from '@/theme/tokens';

/**
 * 그룹 내부 스택.
 * 탭 화면((tabs) 그룹)과, 탭 위에 올라오는 화면(에디터·기도 입력·설정·날짜 상세)을 분리한다.
 * 에디터를 탭 밖에 두는 이유: 작성 중에는 하단 탭으로 새는 경로를 막는 편이 흐름이 낫다.
 *
 * 이 레이아웃이 `[groupId]` 세그먼트 본인이라 파라미터를 확실히 읽을 수 있다 —
 * 하위 화면들은 여기서 내려주는 컨텍스트를 쓴다 (src/lib/groupContext.tsx 참고).
 */
export default function GroupLayout() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();

  return (
    <GroupIdProvider value={groupId}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '600' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="editor/[type]" options={{ title: '기록하기' }} />
        <Stack.Screen name="pray" options={{ title: '기도 제목' }} />
        <Stack.Screen name="settings" options={{ title: '그룹 설정' }} />
        <Stack.Screen name="day/[date]" options={{ title: '기록' }} />
      </Stack>
    </GroupIdProvider>
  );
}
