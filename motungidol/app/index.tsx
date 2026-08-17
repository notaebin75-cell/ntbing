import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Button, Card, EmptyState, ErrorNotice, Loading, Screen, ScreenHeader } from '@/components/ui';
import { getRepository, isDemoMode } from '@/data';
import { useAsync } from '@/lib/useAsync';
import { colors, spacing, typography } from '@/theme/tokens';

/** ① 그룹 선택 화면 — 하단 탭 없음 (§8) */
export default function GroupSelectScreen() {
  const router = useRouter();
  const repo = getRepository();
  const insets = useSafeAreaInsets();
  const [creating, setCreating] = useState(false);

  const load = useCallback(
    async () => ({ me: await repo.getCurrentUser(), groups: await repo.listMyGroups() }),
    [repo],
  );
  const { data, error, loading, reload } = useAsync(load, []);

  // 계정 화면에서 닉네임을 바꾸고 돌아왔을 때 헤더에 바로 반영되도록 재조회한다.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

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

  return (
    <Screen contentStyle={{ paddingTop: insets.top }}>
      <ScreenHeader
        title="모퉁이돌"
        subtitle={data ? `${data.me.display_name}님, 어느 그룹으로 들어갈까요?` : '불러오는 중'}
        right={data ? <Avatar name={data.me.display_name} size={38} /> : undefined}
      />

      {/*
        닉네임 변경·로그아웃 등 계정 관련 조작은 전부 계정 화면에 모아둔다 (app/account.tsx).
        닉네임 변경은 Repository 로만 동작해서 데모 모드에서도 쓸 수 있으므로,
        이 진입점은 데모 여부와 상관없이 항상 보여준다.
      */}
      <Pressable onPress={() => router.push('/account')} accessibilityRole="button" style={styles.accountLink}>
        <Text style={styles.accountLinkText}>계정 · 보안</Text>
      </Pressable>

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
  accountLink: { alignSelf: 'flex-start', marginTop: -spacing.sm },
  accountLinkText: { ...typography.caption, color: colors.textFaint },
  demo: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    backgroundColor: colors.surfaceSunken,
  },
  demoText: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
});
