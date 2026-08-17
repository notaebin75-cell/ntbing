import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Button, Card, EmptyState, ErrorNotice, Loading, Screen, ScreenHeader } from '@/components/ui';
import { getRepository, isDemoMode } from '@/data';
import { useAuth } from '@/lib/authContext';
import { useAsync } from '@/lib/useAsync';
import { colors, spacing, typography } from '@/theme/tokens';

/** ① 그룹 선택 화면 — 하단 탭 없음 (§8) */
export default function GroupSelectScreen() {
  const router = useRouter();
  const repo = getRepository();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const [creating, setCreating] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const load = useCallback(
    async () => ({ me: await repo.getCurrentUser(), groups: await repo.listMyGroups() }),
    [repo],
  );
  const { data, error, loading, reload } = useAsync(load, []);

  const onCreate = async () => {
    setCreating(true);
    try {
      const group = await repo.createGroup(`새 그룹 ${new Date().getMonth() + 1}/${new Date().getDate()}`);
      router.push(`/g/${group.id}`);
    } finally {
      setCreating(false);
      reload();
    }
  };

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      // 성공하면 authContext 상태가 바뀌고 루트의 AuthGate 가 /login 으로 보내준다.
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Screen contentStyle={{ paddingTop: insets.top }}>
      <ScreenHeader
        title="모퉁이돌"
        subtitle={data ? `${data.me.display_name}님, 어느 그룹으로 들어갈까요?` : '불러오는 중'}
        right={data ? <Avatar name={data.me.display_name} size={38} /> : undefined}
      />

      {!isDemoMode() ? (
        <Pressable
          onPress={onSignOut}
          disabled={signingOut}
          accessibilityRole="button"
          style={styles.signOut}
        >
          <Text style={styles.signOutText}>{signingOut ? '로그아웃 중…' : '로그아웃'}</Text>
        </Pressable>
      ) : null}

      {isDemoMode() ? (
        <View style={styles.demo}>
          <Text style={styles.demoText}>
            데모 데이터로 실행 중입니다. Supabase 환경변수를 설정하면 실제 서버에 연결됩니다.
          </Text>
        </View>
      ) : null}

      {error ? <ErrorNotice message={error} /> : null}
      {loading ? <Loading /> : null}

      {data && data.groups.length === 0 && !loading ? (
        <EmptyState
          title="아직 속한 그룹이 없어요"
          description="초대 코드로 참여하거나, 새 그룹을 만들어 리더로 시작할 수 있어요."
        />
      ) : null}

      {data?.groups.map((g) => (
        <Card key={g.id} onPress={() => router.push(`/g/${g.id}`)}>
          <Text style={styles.groupName}>{g.name}</Text>
          <Text style={styles.groupMeta}>멤버 {g.member_count}명</Text>
        </Card>
      ))}

      <View style={styles.actions}>
        <Button
          label="초대 코드로 참여하기"
          onPress={() => router.push('/join')}
          variant="secondary"
        />
        <Button label="새 그룹 만들기" onPress={onCreate} loading={creating} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  groupName: { ...typography.heading, color: colors.text },
  groupMeta: { ...typography.caption, color: colors.textFaint },
  actions: { gap: spacing.md, marginTop: spacing.sm },
  signOut: { alignSelf: 'flex-start', marginTop: -spacing.sm },
  signOutText: { ...typography.caption, color: colors.textFaint },
  demo: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.surfaceSunken,
  },
  demoText: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
});
