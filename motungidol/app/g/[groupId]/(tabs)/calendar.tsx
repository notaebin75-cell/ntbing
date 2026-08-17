import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, ErrorNotice, Loading, Screen, ScreenHeader } from '@/components/ui';
import { getRepository } from '@/data';
import type { CalendarDay } from '@/data/types';
import { useAsync } from '@/lib/useAsync';
import { useGroupId } from '@/lib/groupContext';
import { colors, radius, spacing, typography } from '@/theme/tokens';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const monthKey = (d: Date) => `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`;
const todayKey = () => {
  const d = new Date();
  return `${monthKey(d)}-${`${d.getDate()}`.padStart(2, '0')}`;
};

/**
 * ⑩ 캘린더 — 이중 레이어 (§3.4).
 *   ① 내가 그날 기록했는지 → 도트
 *   ② 그날 그룹원 중 기도제목을 나눈 사람이 있는지 → 별도 아이콘
 */
export default function CalendarScreen() {
  const groupId = useGroupId();
  const router = useRouter();
  const repo = getRepository();
  const insets = useSafeAreaInsets();

  const [cursor, setCursor] = useState(() => new Date());
  const month = monthKey(cursor);

  const load = useCallback(() => repo.listCalendar(groupId, month), [repo, groupId, month]);
  const { data, error, loading, reload } = useAsync(load, [groupId, month]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const shiftMonth = (delta: number) =>
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));

  // 1일이 무슨 요일인지에 맞춰 앞쪽을 빈 칸으로 채운다.
  const firstWeekday = new Date(cursor.getFullYear(), cursor.getMonth(), 1).getDay();
  const cells: (CalendarDay | null)[] = [
    ...Array.from<CalendarDay | null>({ length: firstWeekday }).fill(null),
    ...(data ?? []),
  ];

  return (
    <Screen contentStyle={{ paddingTop: insets.top }}>
      <ScreenHeader
        title={`${cursor.getFullYear()}년 ${cursor.getMonth() + 1}월`}
        right={
          <View style={styles.nav}>
            <Pressable onPress={() => shiftMonth(-1)} hitSlop={8} accessibilityLabel="이전 달">
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Pressable onPress={() => shiftMonth(1)} hitSlop={8} accessibilityLabel="다음 달">
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>
        }
      />

      {error ? <ErrorNotice message={error} /> : null}
      {loading && !data ? <Loading /> : null}

      <Card>
        <View style={styles.weekRow}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={styles.weekday}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, i) => {
            if (!day) return <View key={`blank-${i}`} style={styles.cell} />;
            const isToday = day.date === todayKey();
            return (
              <Pressable
                key={day.date}
                style={styles.cell}
                onPress={() => router.push(`/g/${groupId}/day/${day.date}`)}
                accessibilityRole="button"
                accessibilityLabel={`${day.date}${day.has_my_record ? ', 내 기록 있음' : ''}${
                  day.has_group_prayer ? ', 그룹 기도제목 있음' : ''
                }`}
              >
                <View style={[styles.cellInner, isToday && styles.cellToday]}>
                  <Text style={[styles.dayNumber, isToday && styles.dayNumberToday]}>
                    {Number(day.date.slice(-2))}
                  </Text>
                  <View style={styles.markers}>
                    {/* ① 내 기록 도트 */}
                    <View style={[styles.dot, !day.has_my_record && styles.markerHidden]} />
                    {/* ② 그룹 기도제목 아이콘 */}
                    <Text style={[styles.prayerMark, !day.has_group_prayer && styles.markerHidden]}>
                      기도
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.dot} />
          <Text style={styles.legendText}>내 기록</Text>
        </View>
        <View style={styles.legendItem}>
          <Text style={styles.prayerMark}>기도</Text>
          <Text style={styles.legendText}>그룹 기도제목</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', gap: spacing.xl },
  navText: { color: colors.text, fontSize: 26, lineHeight: 28 },

  weekRow: { flexDirection: 'row' },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    ...typography.caption,
    color: colors.textFaint,
    paddingBottom: spacing.sm,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 0.85, padding: 2 },
  cellInner: {
    flex: 1,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  cellToday: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.text,
  },
  dayNumber: { ...typography.caption, color: colors.textMuted },
  dayNumberToday: { color: colors.text, fontWeight: '600' },

  markers: { alignItems: 'center', gap: 2, height: 18 },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.text },
  prayerMark: { fontSize: 8, color: colors.textMuted },
  markerHidden: { opacity: 0 },

  legend: { flexDirection: 'row', gap: spacing.xl, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  legendText: { ...typography.caption, color: colors.textFaint },
});
