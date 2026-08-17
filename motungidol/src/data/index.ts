import { MockRepository } from './mockRepository';
import type { Repository } from './repository';
import { getSupabase, isSupabaseConfigured } from './supabaseClient';
import { SupabaseRepository } from './supabaseRepository';

/**
 * 실행 시점에 어떤 데이터 소스를 쓸지 결정한다.
 *  - EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY 가 있으면 → Supabase
 *  - 없으면 → 인메모리 목 (데모/개발용)
 */

let instance: Repository | null = null;

export function getRepository(): Repository {
  if (instance) return instance;
  const db = getSupabase();
  instance = db ? new SupabaseRepository(db) : new MockRepository();
  return instance;
}

/** 화면 상단에 "데모 데이터" 배지를 띄울지 판단하는 용도 */
export const isDemoMode = () => !isSupabaseConfigured();

export * from './types';
export type { Repository } from './repository';
