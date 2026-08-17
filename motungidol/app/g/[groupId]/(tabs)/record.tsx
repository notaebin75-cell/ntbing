import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, Screen, ScreenHeader } from '@/components/ui';
import type { RecordType } from '@/data/types';
import { useGroupId } from '@/lib/groupContext';
import { colors, recordTypeStyle, spacing, typography } from '@/theme/tokens';

/** ④ 기록 유형 선택 — 3 Core Pillars (§3.2) */
const OPTIONS: { type: RecordType; icon: keyof typeof Ionicons.glyphMap; description: string }[] = [
  {
    type: 'word',
    icon: 'book-outline',
    description: '오늘 붙든 말씀을 인용하고 짧은 주석을 남겨요',
  },
  {
    type: 'praise',
    icon: 'musical-notes-outline',
    description: '마음에 남은 찬양과 그 곡을 고른 이유를 나눠요',
  },
  {
    type: 'note',
    icon: 'pencil-outline',
    description: '형식 없이 오늘의 묵상이나 일상을 자유롭게 적어요',
  },
];

export default function RecordTypeScreen() {
  const groupId = useGroupId();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <Screen contentStyle={{ paddingTop: insets.top }}>
      <ScreenHeader title="무엇을 기록할까요?" subtitle="부담 없이, 한 가지만 골라주세요" />

      {OPTIONS.map((o) => (
        <Card key={o.type} onPress={() => router.push(`/g/${groupId}/editor/${o.type}`)}>
          <View style={styles.row}>
            <View style={styles.icon}>
              <Ionicons name={o.icon} size={20} color={colors.text} />
            </View>
            <View style={styles.text}>
              <Text style={styles.title}>{recordTypeStyle[o.type].label}</Text>
              <Text style={styles.description}>{o.description}</Text>
            </View>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceSunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xs },
  title: { ...typography.heading, color: colors.text },
  description: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
});
