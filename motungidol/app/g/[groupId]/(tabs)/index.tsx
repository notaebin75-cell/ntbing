import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RecordCard } from '@/components/RecordCard';
import { Card, EmptyState, ErrorNotice, Loading, Screen, ScreenHeader } from '@/components/ui';
import { getRepository } from '@/data';
import type { PrayerWithIntercession } from '@/data/types';
import { useAsync } from '@/lib/useAsync';
import { useGroupId } from '@/lib/groupContext';
import { colors, spacing, typography } from '@/theme/tokens';

/** ③ 그룹 피드 홈 (§3.1) */
export default function FeedScreen() {
  const groupId = useGroupId();
  const router = useRouter();
  const repo = getRepository();
  const insets = useSafeAreaInsets();

  const load = useCallback(
    async () => ({ group: await repo.getGroup(groupId), feed: await repo.listFeed(groupId) }),
    [repo, groupId],
  );
  const { data, error, loading, reload, setData } = useAsync(load, [groupId]);

  // 에디터에서 기록을 저장하고 돌아오면 최신 피드를 다시 불러온다.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const onToggleIntercession = async (prayer: PrayerWithIntercession) => {
    const updated = await repo.toggleIntercession(prayer.id);
    setData((prev) =>
      prev
        ? {
            ...prev,
            feed: prev.feed.map((r) => (r.prayer?.id === updated.id ? { ...r, prayer: updated } : r)),
          }
        : prev,
    );
  };

  return (
    <Screen contentStyle={{ paddingTop: insets.top }}>
      <ScreenHeader
        title={data?.group.name ?? '피드'}
        subtitle={data ? `멤버 ${data.group.member_count}명` : undefined}
        right={
          <Pressable
            onPress={() => router.push(`/g/${groupId}/settings`)}
            accessibilityRole="button"
            accessibilityLabel="그룹 설정"
            hitSlop={8}
          >
            <Ionicons name="settings-outline" size={22} color={colors.textMuted} />
          </Pressable>
        }
      />

      {/* 피드 상단 ＋ 카드 — 새 기록으로 가는 두 번째 진입 경로 (§8) */}
      <Card onPress={() => router.push(`/g/${groupId}/record`)} style={styles.composer}>
        <Text style={styles.composerText}>＋ 오늘의 기록을 남겨보세요</Text>
      </Card>

      {error ? <ErrorNotice message={error} /> : null}
      {loading && !data ? <Loading /> : null}

      {data && data.feed.length === 0 && !loading ? (
        <EmptyState
          title="아직 기록이 없어요"
          description="첫 기록을 남기면 그룹원들이 함께 볼 수 있어요."
        />
      ) : null}

      {data?.feed.map((record) => (
        <RecordCard key={record.id} record={record} onToggleIntercession={onToggleIntercession} />
      ))}

      <View style={{ height: spacing.xl }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  composer: { paddingVertical: spacing.lg },
  composerText: { ...typography.body, color: colors.textMuted },
});
