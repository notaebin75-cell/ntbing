import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, ErrorNotice, Field, Screen } from '@/components/ui';
import { getRepository } from '@/data';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * ② 그룹 참여 화면 — 하단 탭 없음 (§8).
 *
 * §3.1 확정: 두 가지 경로를 모두 지원한다.
 *   ① 초대 링크(motungidol://join?code=ABC123) → 코드가 자동으로 채워진 상태로 진입
 *   ② 코드 직접 입력 (오프라인 소그룹 모임에서 유용)
 */
export default function JoinGroupScreen() {
  const router = useRouter();
  const repo = getRepository();
  const params = useLocalSearchParams<{ code?: string }>();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  // 초대 링크로 들어온 경우 코드 자동 입력
  useEffect(() => {
    if (params.code) setCode(params.code.toUpperCase());
  }, [params.code]);

  const onJoin = async () => {
    setJoining(true);
    setError(null);
    try {
      const group = await repo.joinGroupByCode(code);
      router.replace(`/g/${group.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '참여에 실패했습니다.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <Screen>
      <View style={styles.intro}>
        <Text style={styles.title}>초대 코드를 입력해주세요</Text>
        <Text style={styles.description}>
          그룹 리더가 알려준 6자리 코드를 입력하면 바로 참여할 수 있어요.
        </Text>
      </View>

      <Field
        label="초대 코드"
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
        placeholder="예: K7M2QX"
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={6}
        style={styles.codeInput}
        hint="대소문자는 구분하지 않아요."
      />

      {error ? <ErrorNotice message={error} /> : null}

      <Button label="참여하기" onPress={onJoin} disabled={code.length !== 6} loading={joining} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.sm, paddingTop: spacing.lg },
  title: { ...typography.title, color: colors.text },
  description: { ...typography.body, color: colors.textMuted, lineHeight: 22 },
  codeInput: { fontSize: 24, letterSpacing: 8, textAlign: 'center', paddingVertical: spacing.lg },
});
