import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PrayerBlock, RecordCard, relativeTime } from '@/components/RecordCard';
import { Avatar, Card, EmptyState, ErrorNotice, Loading, Screen } from '@/components/ui';
import { getRepository } from '@/data';
import type { PrayerWithIntercession } from '@/data/types';
import { useAsync } from '@/lib/useAsync';
import { useGroupId } from '@/lib/groupContext';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * 캘린더 날짜 상세 (§3.4).
 * "내 묵상 기록"과 "우리 지체들의 기도제목" 두 섹션으로 나눠 보여주고,
 * 기도제목에는 [함께해요]를 인라인으로 붙인다.
 */
export default function DayDetailScreen() {
  const groupId = useGroupId();
  const { date } = useLocalSearchParams<{ date: string }>();
  const navigation = useNavigation();
  const repo = getRepository();

  const load = useCallback(() => repo.getDayDetail(groupId, date), [repo, groupId, date]);
  const { data, error, loading, setData } = useAsync(load, [groupId, date]);

  useEffect(() => {
    const [, m, d] = date.split('-');
    navigation.setOptions({ title: `${Number(m)}월 ${Number(d)}일` });
  }, [navigation, date]);

  const onToggleIntercession = async (prayer: PrayerWithIntercession) => {
    const updated = await repo.toggleIntercession(prayer.id);
    setData((prev) =>
      prev
        ? {
            myRecords: prev.myRecords.map((r) =>
              r.prayer?.id === updated.id ? { ...r, prayer: updated } : r,
            ),
            groupPrayers: prev.groupPrayers.map((p) => (p.id === updated.id ? updated : p)),
          }
        : prev,
    );
  };

  return (
    <Screen>
      {error ? <ErrorNotice message={error} /> : null}
      {loading && !data ? <Loading /> : null}

      {data ? (
        <>
          <Text style={styles.sectionTitle}>내 묵상 기록</Text>
          {data.myRecords.length === 0 ? (
            <EmptyState title="이 날 남긴 기록이 없어요" />
          ) : (
            data.myRecords.map((r) => (
              <RecordCard key={r.id} record={r} onToggleIntercession={onToggleIntercession} />
            ))
          )}

          <Text style={styles.sectionTitle}>우리 지체들의 기도제목</Text>
          {data.groupPrayers.length === 0 ? (
            <EmptyState title="이 날 나눠진 기도 제목이 없어요" />
          ) : (
            data.groupPrayers.map((p) => (
              <Card key={p.id}>
                <View style={styles.head}>
                  <Avatar name={p.author.display_name} size={28} />
                  <View style={styles.headText}>
                    <Text style={styles.author}>{p.author.display_name}</Text>
                    <Text style={styles.time}>{relativeTime(p.created_at)}</Text>
                  </View>
                </View>
                <PrayerBlock prayer={p} onToggleIntercession={onToggleIntercession} />
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { ...typography.heading, color: colors.text, marginTop: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: 2 },
  author: { ...typography.label, color: colors.text },
  time: { ...typography.caption, color: colors.textFaint },
});
