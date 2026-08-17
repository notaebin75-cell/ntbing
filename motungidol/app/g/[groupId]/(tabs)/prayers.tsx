import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrayerBlock, relativeTime } from '@/components/RecordCard';
import { Avatar, Card, EmptyState, ErrorNotice, Loading, Screen, ScreenHeader, Toggle } from '@/components/ui';
import { getRepository } from '@/data';
import type { PrayerWithIntercession } from '@/data/types';
import { useAsync } from '@/lib/useAsync';
import { useGroupId } from '@/lib/groupContext';
import { colors, spacing, typography } from '@/theme/tokens';

type Scope = 'mine' | 'group';

/**
 * ⑨ 기도 수첩 (§3.3 확정).
 * 별도 탭을 새로 만들지 않고 상단 "내 기도 / 우리 그룹" 토글로 뷰를 전환한다.
 *  - 내 기도: 내가 쓴 기도제목 전체 + [응답 완료] 상태 관리
 *  - 우리 그룹: 그룹원 전체의 미응답 기도제목 모아보기
 */
export default function PrayerBookScreen() {
  const groupId = useGroupId();
  const repo = getRepository();
  const insets = useSafeAreaInsets();
  const [scope, setScope] = useState<Scope>('mine');

  const load = useCallback(() => repo.listPrayers(groupId, scope), [repo, groupId, scope]);
  const { data, error, loading, reload, setData } = useAsync(load, [groupId, scope]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const replace = (updated: PrayerWithIntercession) =>
    setData((prev) => (prev ? prev.map((p) => (p.id === updated.id ? updated : p)) : prev));

  const onToggleIntercession = async (prayer: PrayerWithIntercession) => {
    replace(await repo.toggleIntercession(prayer.id));
  };

  const onToggleAnswered = async (prayer: PrayerWithIntercession) => {
    const updated = await repo.setPrayerAnswered(prayer.id, prayer.status !== 'answered');
    // "우리 그룹" 뷰는 미응답만 보여주므로 응답 완료 처리하면 목록에서 빠져야 한다.
    if (scope === 'group' && updated.status === 'answered') reload();
    else replace(updated);
  };

  return (
    <Screen contentStyle={{ paddingTop: insets.top }}>
      <ScreenHeader title="기도 수첩" />

      <Toggle<Scope>
        value={scope}
        onChange={setScope}
        options={[
          { value: 'mine', label: '내 기도' },
          { value: 'group', label: '우리 그룹' },
        ]}
      />

      {error ? <ErrorNotice message={error} /> : null}
      {loading && !data ? <Loading /> : null}

      {data && data.length === 0 && !loading ? (
        <EmptyState
          title={scope === 'mine' ? '아직 남긴 기도 제목이 없어요' : '지금은 나눠진 기도 제목이 없어요'}
          description={
            scope === 'mine'
              ? '기록을 남길 때 기도 제목을 함께 적으면 여기에 모여요.'
              : '그룹원이 기도 제목을 나누면 여기에 모여요.'
          }
        />
      ) : null}

      {data?.map((prayer) => (
        <Card key={prayer.id}>
          <View style={styles.head}>
            <Avatar name={prayer.author.display_name} size={28} />
            <View style={styles.headText}>
              <Text style={styles.author}>{prayer.author.display_name}</Text>
              <Text style={styles.time}>{relativeTime(prayer.created_at)}</Text>
            </View>
            {scope === 'mine' ? (
              <Pressable
                onPress={() => onToggleAnswered(prayer)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.answerButton,
                  prayer.status === 'answered' && styles.answerButtonActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.answerText,
                    prayer.status === 'answered' && styles.answerTextActive,
                  ]}
                >
                  {prayer.status === 'answered' ? '응답 완료' : '응답 표시'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <PrayerBlock prayer={prayer} onToggleIntercession={onToggleIntercession} />
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: 2 },
  author: { ...typography.label, color: colors.text },
  time: { ...typography.caption, color: colors.textFaint },
  answerButton: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  answerButtonActive: { backgroundColor: colors.text, borderColor: colors.text },
  answerText: { ...typography.caption, color: colors.textMuted },
  answerTextActive: { color: colors.textInverse },
  pressed: { opacity: 0.72 },
});
