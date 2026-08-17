import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getSupabase, isSupabaseConfigured } from '@/data/supabaseClient';

/**
 * 앱 전역 인증 상태.
 *
 * 데모 모드(Supabase 미설정)에서는 애초에 "로그인" 개념이 없으므로 항상 signed-in 으로
 * 취급한다 — 기존처럼 로그인 화면 없이 바로 그룹 선택으로 들어간다.
 *
 * Supabase 가 설정된 경우에만 실제 세션을 추적한다. 초기 세션 조회(getSession)와
 * 이후 변화(onAuthStateChange, 로그인/로그아웃/토큰 만료)를 모두 반영한다.
 */

type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

interface AuthContextValue {
  status: AuthStatus;
  /**
   * 현재 기기에서만 로그아웃한다 (데모 모드에서는 세션이 없어 아무 일도 하지 않는다).
   *
   * 주의: supabase-js 의 `auth.signOut()` 은 인자를 안 주면 기본값이 'global' 이라
   * 그룹원이 여러 기기에서 로그인해 있어도 전부 로그아웃돼 버린다. 일반적인 "로그아웃"
   * 버튼 기대 동작과 다르므로 반드시 `{ scope: 'local' }` 를 명시해야 한다.
   * 다른 기기를 전부 로그아웃시키는 기능은 계정 보안 화면(app/account.tsx)의
   * "다른 기기에서 모두 로그아웃"(scope: 'others')이 따로 담당한다.
   */
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const demo = !isSupabaseConfigured();
  const [status, setStatus] = useState<AuthStatus>(demo ? 'signed-in' : 'loading');

  useEffect(() => {
    if (demo) return;
    const db = getSupabase();
    if (!db) return;

    let mounted = true;

    db.auth.getSession().then(({ data }) => {
      if (mounted) setStatus(data.session ? 'signed-in' : 'signed-out');
    });

    const { data: subscription } = db.auth.onAuthStateChange((_event, session) => {
      setStatus(session ? 'signed-in' : 'signed-out');
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [demo]);

  const signOut = async () => {
    if (demo) return;
    await getSupabase()?.auth.signOut({ scope: 'local' });
  };

  const value = useMemo(() => ({ status, signOut }), [status]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth 는 AuthProvider 하위에서만 쓸 수 있습니다.');
  return ctx;
}
