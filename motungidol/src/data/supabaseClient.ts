import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase 클라이언트.
 *
 * 환경변수(EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY)가 설정돼 있을 때만
 * 생성되고, 없으면 null 을 반환한다. 호출부(src/data/index.ts)는 null 이면 목 어댑터로
 * 자동 전환하므로 자격증명 없이도 앱이 정상 실행된다.
 *
 * anon key 는 공개돼도 되는 키다 — 실제 접근 제어는 §13의 RLS 정책이 담당한다.
 */

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

let cached: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (cached !== undefined) return cached;

  if (!url || !anonKey) {
    cached = null;
    return cached;
  }

  cached = createClient(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      // RN 에는 URL 기반 세션 감지가 없다 (딥링크로 별도 처리)
      detectSessionInUrl: false,
    },
  });
  return cached;
}

export const isSupabaseConfigured = () => Boolean(url && anonKey);
