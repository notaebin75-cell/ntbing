import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, ErrorNotice, Field, Loading, Screen, ScreenHeader } from '@/components/ui';
import { getRepository, isDemoMode } from '@/data';
import { getSupabase } from '@/data/supabaseClient';
import { useAuth } from '@/lib/authContext';
import { translateAuthError } from '@/lib/authErrors';
import { useAsync } from '@/lib/useAsync';
import { colors, radius, spacing, typography } from '@/theme/tokens';

/**
 * 계정 보안 화면.
 *
 * 닉네임 변경은 Repository 를 통해서만 동작해서 데모 모드에서도 그대로 쓸 수 있다.
 * 반면 비밀번호 변경·기기별 로그아웃은 실제 Supabase 세션이 있어야만 의미가 있는
 * 기능이라 Supabase 연결 시에만 보여준다.
 */
export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const demo = isDemoMode();
  const repo = getRepository();

  // --------------------------------------------------------------- 닉네임

  const loadMe = useCallback(() => repo.getCurrentUser(), [repo]);
  const { data: me, loading: loadingMe, setData: setMe } = useAsync(loadMe, []);

  const [nickname, setNickname] = useState('');
  useEffect(() => {
    if (me) setNickname(me.display_name);
  }, [me]);

  const [nicknameError, setNicknameError] = useState<string | null>(null);
  const [nicknameNotice, setNicknameNotice] = useState<string | null>(null);
  const [savingNickname, setSavingNickname] = useState(false);

  const trimmedNickname = nickname.trim();
  const nicknameUnchanged = !me || trimmedNickname === me.display_name;

  const onSaveNickname = async () => {
    setNicknameError(null);
    setNicknameNotice(null);
    setSavingNickname(true);
    try {
      const updated = await repo.updateDisplayName(trimmedNickname);
      setMe(updated);
      setNicknameNotice('닉네임을 변경했습니다.');
    } catch (e) {
      setNicknameError(e instanceof Error ? e.message : '문제가 생겼습니다.');
    } finally {
      setSavingNickname(false);
    }
  };

  // ------------------------------------------------------------- 이메일

  const loadEmail = useCallback(async () => {
    const db = getSupabase();
    if (!db) return null;
    const { data } = await db.auth.getUser();
    return data.user?.email ?? null;
  }, []);
  const { data: email, loading: loadingEmail } = useAsync(loadEmail, []);

  // --------------------------------------------------------- 비밀번호 변경

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);

  const onChangePassword = async () => {
    setPasswordError(null);
    setPasswordNotice(null);

    if (newPassword.length < 6) {
      setPasswordError('새 비밀번호는 6자 이상이어야 합니다.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('새 비밀번호가 서로 다릅니다.');
      return;
    }
    if (!email) {
      setPasswordError('이메일 정보를 불러오지 못했습니다.');
      return;
    }

    const db = getSupabase();
    if (!db) return;

    setChangingPassword(true);
    try {
      // 로그인된 세션만으로 비밀번호를 바꿀 수 있게 두면, 잠금 안 된 채 방치된 기기에서
      // 계정을 통째로 빼앗길 수 있다. 현재 비밀번호를 다시 확인해 본인임을 재검증한다.
      const { error: reauthError } = await db.auth.signInWithPassword({ email, password: currentPassword });
      if (reauthError) {
        setPasswordError('현재 비밀번호가 올바르지 않습니다.');
        return;
      }

      const { error: updateError } = await db.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;

      setPasswordNotice('비밀번호를 변경했습니다.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e) {
      setPasswordError(e instanceof Error ? translateAuthError(e.message) : '문제가 생겼습니다.');
    } finally {
      setChangingPassword(false);
    }
  };

  // ------------------------------------------------------------- 세션

  const [othersError, setOthersError] = useState<string | null>(null);
  const [othersNotice, setOthersNotice] = useState<string | null>(null);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  const onSignOutOthers = async () => {
    const db = getSupabase();
    if (!db) return;

    setOthersError(null);
    setOthersNotice(null);
    setSigningOutOthers(true);
    try {
      // scope: 'others' 는 SIGNED_OUT 이벤트를 띄우지 않는다 — 지금 이 기기의 세션은
      // 그대로 유지된 채, 다른 기기들의 refresh token 만 서버에서 무효화된다.
      const { error } = await db.auth.signOut({ scope: 'others' });
      if (error) throw error;
      setOthersNotice('다른 기기의 로그인이 모두 해제됐습니다.');
    } catch (e) {
      setOthersError(e instanceof Error ? translateAuthError(e.message) : '문제가 생겼습니다.');
    } finally {
      setSigningOutOthers(false);
    }
  };

  const [signingOut, setSigningOut] = useState(false);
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
      <ScreenHeader title="계정 · 보안" />

      <Card style={styles.section}>
        <Text style={styles.sectionTitle}>닉네임</Text>
        <Text style={styles.sectionHint}>그룹원들에게 이 이름으로 보여요.</Text>
        {loadingMe ? (
          <Loading />
        ) : (
          <Field label="닉네임" value={nickname} onChangeText={setNickname} placeholder="표시할 이름" />
        )}
        {nicknameNotice ? <Text style={styles.notice}>{nicknameNotice}</Text> : null}
        {nicknameError ? <ErrorNotice message={nicknameError} /> : null}
        <Button
          label="닉네임 저장"
          onPress={onSaveNickname}
          loading={savingNickname}
          disabled={!trimmedNickname || nicknameUnchanged}
          variant="secondary"
        />
      </Card>

      {demo ? (
        <View style={styles.demoNotice}>
          <Text style={styles.demoNoticeText}>
            비밀번호 변경, 기기별 로그아웃 등 계정 보안 기능은 Supabase 에 연결된 실제
            계정에서만 사용할 수 있어요. 지금은 데모 데이터로 실행 중입니다.
          </Text>
        </View>
      ) : (
        <>
          <Card>
            <Text style={styles.label}>이메일</Text>
            {loadingEmail ? <Loading /> : <Text style={styles.value}>{email ?? '알 수 없음'}</Text>}
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>비밀번호 변경</Text>
            <Field
              label="현재 비밀번호"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="본인 확인용"
            />
            <Field
              label="새 비밀번호"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="6자 이상"
            />
            <Field
              label="새 비밀번호 확인"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
            />
            {passwordNotice ? <Text style={styles.notice}>{passwordNotice}</Text> : null}
            {passwordError ? <ErrorNotice message={passwordError} /> : null}
            <Button
              label="비밀번호 변경"
              onPress={onChangePassword}
              loading={changingPassword}
              disabled={!currentPassword || !newPassword || !confirmPassword}
              variant="secondary"
            />
          </Card>

          <Card style={styles.section}>
            <Text style={styles.sectionTitle}>로그인 세션</Text>
            <Text style={styles.sectionHint}>
              다른 기기(예: 예전에 쓰던 폰)에 로그인 상태가 남아있는 게 걱정되면, 그 기기들만
              로그아웃시킬 수 있어요. 지금 이 기기는 로그인 상태로 유지됩니다.
            </Text>
            {othersNotice ? <Text style={styles.notice}>{othersNotice}</Text> : null}
            {othersError ? <ErrorNotice message={othersError} /> : null}
            <Button
              label="다른 기기에서 모두 로그아웃"
              onPress={onSignOutOthers}
              loading={signingOutOthers}
              variant="secondary"
            />
          </Card>

          <Button label="이 기기에서 로그아웃" onPress={onSignOut} loading={signingOut} variant="ghost" />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { ...typography.caption, color: colors.textFaint },
  value: { ...typography.heading, color: colors.text },
  section: { gap: spacing.md },
  sectionTitle: { ...typography.heading, color: colors.text },
  sectionHint: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
  notice: { ...typography.label, color: colors.text },
  demoNotice: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    backgroundColor: colors.surfaceSunken,
  },
  demoNoticeText: { ...typography.caption, color: colors.textMuted, lineHeight: 18 },
});
