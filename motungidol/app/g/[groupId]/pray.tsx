import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, ErrorNotice, Field, Screen } from '@/components/ui';
import { getRepository } from '@/data';
import { useGroupId } from '@/lib/groupContext';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * ⑧ 기도 제목 입력 (§3.3 확정: 선택형, 스킵 가능).
 * 기록은 이미 저장된 상태로 들어오므로, 여기서 건너뛰어도 기록은 그대로 남는다.
 */
export default function PrayerInputScreen() {
  const groupId = useGroupId();
  const { recordId } = useLocalSearchParams<{ recordId: string }>();
  const router = useRouter();
  const repo = getRepository();

  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * 피드로 복귀.
   *
   * 여기서 `router.replace('/g/<id>')` 를 쓰면 안 된다 — 이 화면은 그룹 스택 위에 올라와
   * 있어서, 같은 경로로 replace 하면 이미 스택 맨 아래 있는 (tabs) 라우트를 파라미터 없이
   * 다시 얹게 되고 피드가 groupId 를 잃는다("그룹을 찾을 수 없습니다"로 나타남).
   * 스택을 되감아 원래의 (tabs) 인스턴스로 돌아가는 것이 맞다.
   */
  const goToFeed = () => {
    if (router.canDismiss()) router.dismissAll();
    // 되감기만 하면 기록을 시작했던 "기록" 탭으로 돌아간다. 방금 올린 글을 바로 보여주는 게
    // 자연스러우므로 피드 탭으로 옮겨준다.
    router.navigate({ pathname: '/g/[groupId]', params: { groupId } });
  };

  const onSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await repo.addPrayer(recordId, content);
      goToFeed();
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장에 실패했습니다.');
      setSaving(false);
    }
  };

  return (
    <Screen>
      <View style={styles.intro}>
        <Text style={styles.title}>기도 제목을 함께 나눌까요?</Text>
        <Text style={styles.description}>
          적지 않아도 방금 남긴 기록은 그대로 저장돼요. 나누고 싶은 게 있을 때만 적어주세요.
        </Text>
      </View>

      <Field
        label="오늘의 기도"
        value={content}
        onChangeText={setContent}
        placeholder="그룹원들이 함께 기도해주면 좋을 내용을 적어주세요"
        multiline
      />

      {error ? <ErrorNotice message={error} /> : null}

      <View style={styles.actions}>
        <Button
          label="기도 제목 추가하기"
          onPress={onSave}
          disabled={!content.trim()}
          loading={saving}
        />
        <Button label="건너뛰기" onPress={goToFeed} variant="ghost" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.sm, paddingTop: spacing.lg },
  title: { ...typography.title, color: colors.text },
  description: { ...typography.body, color: colors.textMuted, lineHeight: 22 },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
