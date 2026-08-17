import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ErrorNotice, Field, Screen, Toggle } from '@/components/ui';
import { getSupabase } from '@/data/supabaseClient';
import { colors, spacing, typography } from '@/theme/tokens';

/**
 * 로그인 / 회원가입.
 *
 * Supabase 가 설정되지 않은 데모 모드에서는 이 화면에 아예 오지 않는다
 * (app/_layout.tsx 의 AuthGate 참고). 여기 오는 경우는 실제 Supabase 프로젝트에
 * 연결돼 있고 세션이 없는 상태뿐이다.
 *
 * 회원가입 성공 후에도 세션이 바로 생기지 않을 수 있다 — Supabase 프로젝트의
 * Auth 설정에서 "Confirm email" 이 켜져 있으면 이메일 인증 전까지 로그인이 안 된다.
 * (로컬 개발 중에는 Supabase 대시보드 Authentication > Providers > Email 에서 꺼두면 편하다.)
 */

type Mode = 'signin' | 'signup';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const onSubmit = async () => {
    const db = getSupabase();
    if (!db) {
      setError('Supabase 가 설정되지 않았습니다.');
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await db.auth.signUp({
          email: email.trim(),
          password,
          // handle_new_auth_user 트리거(supabase/002_app_support.sql)가
          // 이 메타데이터로 users 프로필의 display_name 을 채운다.
          options: { data: { display_name: displayName.trim() } },
        });
        if (signUpError) throw signUpError;

        if (!data.session) {
          // 이메일 확인이 켜져 있으면 가입은 됐어도 세션은 아직 없다.
          setNotice('가입 확인 메일을 보냈습니다. 메일의 링크를 눌러 확인한 뒤 로그인해주세요.');
          switchMode('signin');
        }
        // data.session 이 바로 있으면(이메일 확인이 꺼진 프로젝트) authContext 의
        // onAuthStateChange 가 상태를 갱신하고, 루트의 AuthGate 가 자동으로 넘겨준다.
      } else {
        const { error: signInError } = await db.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (e) {
      setError(e instanceof Error ? translateAuthError(e.message) : '문제가 생겼습니다.');
    } finally {
      setBusy(false);
    }
  };

  const canSubmit =
    email.trim().length > 0 && password.length >= 6 && (mode === 'signin' || displayName.trim().length > 0);

  return (
    <Screen contentStyle={{ paddingTop: insets.top + spacing.xl }}>
      <View style={styles.intro}>
        <Text style={styles.title}>모퉁이돌</Text>
        <Text style={styles.subtitle}>
          {mode === 'signin' ? '다시 오셨네요' : '처음이시군요, 환영합니다'}
        </Text>
      </View>

      <Toggle<Mode>
        value={mode}
        onChange={switchMode}
        options={[
          { value: 'signin', label: '로그인' },
          { value: 'signup', label: '회원가입' },
        ]}
      />

      {mode === 'signup' ? (
        <Field
          label="이름"
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="그룹원들에게 보일 이름"
          autoCapitalize="none"
          autoCorrect={false}
        />
      ) : null}

      <Field
        label="이메일"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        autoComplete="email"
      />

      <Field
        label="비밀번호"
        value={password}
        onChangeText={setPassword}
        placeholder="6자 이상"
        secureTextEntry
        autoCapitalize="none"
        autoComplete={mode === 'signin' ? 'password' : 'password-new'}
      />

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {error ? <ErrorNotice message={error} /> : null}

      <Button
        label={mode === 'signin' ? '로그인' : '가입하기'}
        onPress={onSubmit}
        disabled={!canSubmit}
        loading={busy}
      />
    </Screen>
  );
}

function translateAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 올바르지 않습니다.';
  if (/email not confirmed/i.test(message)) return '이메일 확인이 필요합니다. 받은 메일함을 확인해주세요.';
  if (/user already registered/i.test(message)) return '이미 가입된 이메일입니다. 로그인해주세요.';
  if (/password should be at least/i.test(message)) return '비밀번호는 6자 이상이어야 합니다.';
  return message;
}

const styles = StyleSheet.create({
  intro: { gap: spacing.sm, paddingBottom: spacing.sm },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted },
  notice: { ...typography.label, color: colors.text },
});
