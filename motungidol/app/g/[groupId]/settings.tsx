import * as Clipboard from 'expo-clipboard';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorNotice, Loading, Screen } from '@/components/ui';
import { getRepository } from '@/data';
import { useAsync } from '@/lib/useAsync';
import { useGroupId } from '@/lib/groupContext';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * 그룹 설정 — 초대 코드 확인/공유/재발급 (§3.1).
 * 재발급은 리더만 가능하다(권한 확인은 데이터 계층에서 처리).
 */
export default function GroupSettingsScreen() {
  const groupId = useGroupId();
  const repo = getRepository();

  const load = useCallback(
    async () => ({ group: await repo.getGroup(groupId), me: await repo.getCurrentUser() }),
    [repo, groupId],
  );
  const { data, error, loading, reload } = useAsync(load, [groupId]);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const inviteLink = data ? `motungidol://join?code=${data.group.invite_code}` : '';
  const isLeader = data ? data.group.leader_id === data.me.id : false;

  const onCopy = async () => {
    await Clipboard.setStringAsync(inviteLink);
    setNotice('초대 링크를 복사했어요.');
  };

  const onRegenerate = async () => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await repo.regenerateInviteCode(groupId);
      setNotice('새 코드를 발급했어요. 이전 코드는 더 이상 사용할 수 없어요.');
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '재발급에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {error ? <ErrorNotice message={error} /> : null}
      {loading && !data ? <Loading /> : null}

      {data ? (
        <>
          <Card>
            <Text style={styles.label}>그룹 이름</Text>
            <Text style={styles.value}>{data.group.name}</Text>
          </Card>

          <Card>
            <Text style={styles.label}>초대 코드</Text>
            <Text style={styles.code}>{data.group.invite_code}</Text>
            <Text style={styles.hint}>
              오프라인 모임에서는 이 6자리를 불러주고, 온라인에서는 아래 링크를 보내면 코드가
              자동으로 입력돼요.
            </Text>
            <Text style={styles.link}>{inviteLink}</Text>
          </Card>

          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {actionError ? <ErrorNotice message={actionError} /> : null}

          <View style={styles.actions}>
            <Button label="초대 링크 복사" onPress={onCopy} variant="secondary" />
            {isLeader ? (
              <Button label="코드 재발급" onPress={onRegenerate} loading={busy} variant="ghost" />
            ) : null}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { ...typography.caption, color: colors.textFaint },
  value: { ...typography.heading, color: colors.text },
  code: { fontSize: 30, letterSpacing: 8, color: colors.text, fontWeight: '700' },
  hint: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  link: { ...typography.caption, color: colors.textFaint },
  notice: { ...typography.label, color: colors.text },
  actions: { gap: spacing.sm },
});
