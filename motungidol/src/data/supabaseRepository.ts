import type { SupabaseClient } from '@supabase/supabase-js';

import type { Repository } from './repository';
import type {
  CalendarDay,
  CreateRecordInput,
  FeedRecord,
  GroupSummary,
  PrayerWithIntercession,
  User,
} from './types';

/**
 * Supabase(PostgreSQL) 어댑터 — §13 스키마 기준.
 *
 * 주의: 이 어댑터는 supabase/001_schema.sql 에 더해 supabase/002_app_support.sql 이
 * 함께 적용돼 있어야 동작한다. §13 스키마만으로는 다음 세 가지가 불가능하기 때문이다.
 *   1. 그룹 생성 — groups 테이블에 INSERT 정책이 없음
 *   2. 코드로 그룹 참여 — groups SELECT 정책이 "이미 멤버인 그룹"만 허용하므로
 *      가입 전에는 코드로 그룹을 조회할 수 없음 → SECURITY DEFINER RPC 로 우회
 *   3. 회원가입 시 users 프로필 행 생성 — users 에 INSERT 정책이 없음 → 트리거로 처리
 *
 * 이 파일은 실제 Supabase 프로젝트에 연결해 검증하지 않았다(이 환경에 프로젝트가 없음).
 * 목 어댑터와 동일한 인터페이스를 구현하므로 화면 코드 변경 없이 교체된다.
 */

/** 피드 카드 한 장에 필요한 모든 관계를 한 번에 가져오는 select 절 */
const RECORD_SELECT = `
  id, group_id, user_id, type, content, created_at,
  author:users!records_user_id_fkey ( id, display_name, avatar_url ),
  word:record_word_details ( bible_version, book, chapter, verse_start, verse_end, verse_text ),
  praise:record_praise_details ( youtube_video_id, title, channel_title, thumbnail_url ),
  images:record_images ( image_url, order_index ),
  record_hashtags ( hashtags ( name ) ),
  prayers (
    id, record_id, group_id, user_id, content, status, created_at, answered_at,
    author:users!prayers_user_id_fkey ( id, display_name, avatar_url ),
    prayer_intercessions ( user_id, users ( id, display_name, avatar_url ) )
  )
`;

const PRAYER_SELECT = `
  id, record_id, group_id, user_id, content, status, created_at, answered_at,
  author:users!prayers_user_id_fkey ( id, display_name, avatar_url ),
  prayer_intercessions ( user_id, users ( id, display_name, avatar_url ) )
`;

/** Supabase 는 1:1 관계도 배열로 줄 때가 있어 첫 원소를 꺼내는 헬퍼 */
const one = <T>(v: T | T[] | null | undefined): T | null =>
  Array.isArray(v) ? (v[0] ?? null) : (v ?? null);

const monthRange = (month: string) => {
  const [year, mon] = month.split('-').map(Number);
  const start = new Date(Date.UTC(year, mon - 1, 1));
  const end = new Date(Date.UTC(year, mon, 1));
  return { start: start.toISOString(), end: end.toISOString(), dayCount: new Date(year, mon, 0).getDate() };
};

const dateKey = (iso: string) => iso.slice(0, 10);

export class SupabaseRepository implements Repository {
  constructor(private readonly db: SupabaseClient) {}

  private async requireUserId(): Promise<string> {
    const { data, error } = await this.db.auth.getUser();
    if (error || !data.user) throw new Error('로그인이 필요합니다.');
    return data.user.id;
  }

  private mapPrayer(row: any, meId: string): PrayerWithIntercession {
    const intercessions: any[] = row.prayer_intercessions ?? [];
    return {
      id: row.id,
      record_id: row.record_id,
      group_id: row.group_id,
      user_id: row.user_id,
      content: row.content,
      status: row.status,
      created_at: row.created_at,
      answered_at: row.answered_at,
      author: one<User>(row.author) ?? { id: row.user_id, display_name: '알 수 없음', avatar_url: null },
      intercessors: intercessions
        .map((i) => one<User>(i.users))
        .filter((u): u is User => Boolean(u)),
      joined_by_me: intercessions.some((i) => i.user_id === meId),
    };
  }

  private mapRecord(row: any, meId: string): FeedRecord {
    const prayerRow = one<any>(row.prayers);
    const images: any[] = row.images ?? [];
    return {
      id: row.id,
      group_id: row.group_id,
      user_id: row.user_id,
      type: row.type,
      content: row.content,
      created_at: row.created_at,
      author: one<User>(row.author) ?? { id: row.user_id, display_name: '알 수 없음', avatar_url: null },
      hashtags: (row.record_hashtags ?? [])
        .map((rh: any) => one<any>(rh.hashtags)?.name)
        .filter(Boolean),
      images: [...images]
        .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
        .map((i) => i.image_url),
      word: one(row.word),
      praise: one(row.praise),
      prayer: prayerRow ? this.mapPrayer(prayerRow, meId) : null,
    };
  }

  // supabase-js 를 제네릭 DB 타입 없이 쓰고 있어 응답 data 는 any 로 들어온다.
  // 호출부에서 기대 타입을 명시하도록 T 를 열어둔다.
  private unwrap<T = any>(res: { data: any; error: { message: string } | null }): T {
    if (res.error) throw new Error(res.error.message);
    if (res.data === null) throw new Error('데이터를 찾을 수 없습니다.');
    return res.data;
  }

  // ------------------------------------------------------------------- API

  async getCurrentUser(): Promise<User> {
    const id = await this.requireUserId();
    const data = this.unwrap(
      await this.db.from('users').select('id, display_name, avatar_url').eq('id', id).single(),
    );
    return data as User;
  }

  async updateDisplayName(displayName: string): Promise<User> {
    const meId = await this.requireUserId();
    const trimmed = displayName.trim();
    if (!trimmed) throw new Error('닉네임을 입력해주세요.');
    // 001_schema.sql 의 users_update_self 정책(id = auth.uid())이 이미 이 업데이트를 허용한다.
    const data = this.unwrap(
      await this.db
        .from('users')
        .update({ display_name: trimmed })
        .eq('id', meId)
        .select('id, display_name, avatar_url')
        .single(),
    );
    return data as User;
  }

  async listMyGroups(): Promise<GroupSummary[]> {
    const meId = await this.requireUserId();
    const rows = this.unwrap(
      await this.db
        .from('group_members')
        .select('groups ( id, name, invite_code, leader_id, created_at )')
        .eq('user_id', meId),
    ) as any[];

    const groups = rows.map((r) => one<any>(r.groups)).filter(Boolean);
    if (groups.length === 0) return [];

    // RLS 상 같은 그룹 멤버는 서로 조회 가능하므로 멤버 수를 한 번에 집계한다.
    const counts = this.unwrap(
      await this.db
        .from('group_members')
        .select('group_id')
        .in(
          'group_id',
          groups.map((g) => g.id),
        ),
    ) as { group_id: string }[];

    return groups.map((g) => ({
      ...g,
      member_count: counts.filter((c) => c.group_id === g.id).length,
    }));
  }

  async joinGroupByCode(code: string): Promise<GroupSummary> {
    // 가입 전에는 groups SELECT 가 RLS 로 막히므로 SECURITY DEFINER RPC 를 사용한다.
    const data = this.unwrap(
      await this.db.rpc('join_group_by_code', { p_code: code.trim().toUpperCase() }),
    ) as any;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new Error('그 코드에 해당하는 그룹이 없습니다. 코드를 다시 확인해주세요.');
    return row as GroupSummary;
  }

  async createGroup(name: string): Promise<GroupSummary> {
    const data = this.unwrap(await this.db.rpc('create_group', { p_name: name.trim() })) as any;
    const row = Array.isArray(data) ? data[0] : data;
    return row as GroupSummary;
  }

  async getGroup(groupId: string): Promise<GroupSummary> {
    const group = this.unwrap(
      await this.db
        .from('groups')
        .select('id, name, invite_code, leader_id, created_at')
        .eq('id', groupId)
        .single(),
    ) as any;
    const members = this.unwrap(
      await this.db.from('group_members').select('user_id').eq('group_id', groupId),
    ) as unknown[];
    return { ...group, member_count: members.length };
  }

  async regenerateInviteCode(groupId: string): Promise<string> {
    const data = this.unwrap(
      await this.db.rpc('regenerate_invite_code', { p_group_id: groupId }),
    ) as any;
    return typeof data === 'string' ? data : data?.invite_code;
  }

  async listFeed(groupId: string): Promise<FeedRecord[]> {
    const meId = await this.requireUserId();
    const rows = this.unwrap(
      await this.db
        .from('records')
        .select(RECORD_SELECT)
        .eq('group_id', groupId)
        .order('created_at', { ascending: false }),
    ) as any[];
    return rows.map((r) => this.mapRecord(r, meId));
  }

  async createRecord(input: CreateRecordInput): Promise<FeedRecord> {
    const meId = await this.requireUserId();

    const record = this.unwrap(
      await this.db
        .from('records')
        .insert({
          group_id: input.group_id,
          user_id: meId,
          type: input.type,
          content: input.content,
        })
        .select('id')
        .single(),
    ) as { id: string };

    if (input.type === 'word' && input.word) {
      const { error } = await this.db
        .from('record_word_details')
        .insert({ record_id: record.id, ...input.word });
      if (error) throw new Error(error.message);
    }

    if (input.type === 'praise' && input.praise) {
      const { error } = await this.db
        .from('record_praise_details')
        .insert({ record_id: record.id, ...input.praise });
      if (error) throw new Error(error.message);
    }

    if (input.images?.length) {
      const { error } = await this.db.from('record_images').insert(
        input.images.map((image_url, order_index) => ({
          record_id: record.id,
          image_url,
          order_index,
        })),
      );
      if (error) throw new Error(error.message);
    }

    if (input.hashtags?.length) {
      // 해시태그는 전역 유니크이므로 upsert 후 연결한다.
      const tags = this.unwrap(
        await this.db
          .from('hashtags')
          .upsert(
            input.hashtags.map((name) => ({ name })),
            { onConflict: 'name', ignoreDuplicates: false },
          )
          .select('id, name'),
      ) as { id: string; name: string }[];

      const { error } = await this.db
        .from('record_hashtags')
        .insert(tags.map((t) => ({ record_id: record.id, hashtag_id: t.id })));
      if (error) throw new Error(error.message);
    }

    const full = this.unwrap(
      await this.db.from('records').select(RECORD_SELECT).eq('id', record.id).single(),
    );
    return this.mapRecord(full, meId);
  }

  async addPrayer(recordId: string, content: string): Promise<PrayerWithIntercession> {
    const meId = await this.requireUserId();
    const record = this.unwrap(
      await this.db.from('records').select('group_id').eq('id', recordId).single(),
    ) as { group_id: string };

    const inserted = this.unwrap(
      await this.db
        .from('prayers')
        .insert({
          record_id: recordId,
          group_id: record.group_id,
          user_id: meId,
          content: content.trim(),
        })
        .select(PRAYER_SELECT)
        .single(),
    );
    return this.mapPrayer(inserted, meId);
  }

  async toggleIntercession(prayerId: string): Promise<PrayerWithIntercession> {
    const meId = await this.requireUserId();
    const existing = await this.db
      .from('prayer_intercessions')
      .select('id')
      .eq('prayer_id', prayerId)
      .eq('user_id', meId)
      .maybeSingle();
    if (existing.error) throw new Error(existing.error.message);

    if (existing.data) {
      const { error } = await this.db
        .from('prayer_intercessions')
        .delete()
        .eq('prayer_id', prayerId)
        .eq('user_id', meId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await this.db
        .from('prayer_intercessions')
        .insert({ prayer_id: prayerId, user_id: meId });
      if (error) throw new Error(error.message);
    }

    const row = this.unwrap(
      await this.db.from('prayers').select(PRAYER_SELECT).eq('id', prayerId).single(),
    );
    return this.mapPrayer(row, meId);
  }

  async setPrayerAnswered(prayerId: string, answered: boolean): Promise<PrayerWithIntercession> {
    const meId = await this.requireUserId();
    const row = this.unwrap(
      await this.db
        .from('prayers')
        .update({
          status: answered ? 'answered' : 'pending',
          answered_at: answered ? new Date().toISOString() : null,
        })
        .eq('id', prayerId)
        .select(PRAYER_SELECT)
        .single(),
    );
    return this.mapPrayer(row, meId);
  }

  async listPrayers(groupId: string, scope: 'mine' | 'group'): Promise<PrayerWithIntercession[]> {
    const meId = await this.requireUserId();
    let query = this.db
      .from('prayers')
      .select(PRAYER_SELECT)
      .eq('group_id', groupId)
      .order('created_at', { ascending: false });

    // 내 기도: 내가 쓴 것 전체(응답 완료 포함) / 우리 그룹: 그룹 전체의 미응답 (§3.3)
    query = scope === 'mine' ? query.eq('user_id', meId) : query.eq('status', 'pending');

    const rows = this.unwrap(await query) as any[];
    return rows.map((r) => this.mapPrayer(r, meId));
  }

  async listCalendar(groupId: string, month: string): Promise<CalendarDay[]> {
    const meId = await this.requireUserId();
    const { start, end, dayCount } = monthRange(month);

    const myRecords = this.unwrap(
      await this.db
        .from('records')
        .select('created_at')
        .eq('group_id', groupId)
        .eq('user_id', meId)
        .gte('created_at', start)
        .lt('created_at', end),
    ) as { created_at: string }[];

    const groupPrayers = this.unwrap(
      await this.db
        .from('prayers')
        .select('created_at')
        .eq('group_id', groupId)
        .gte('created_at', start)
        .lt('created_at', end),
    ) as { created_at: string }[];

    const mine = new Set(myRecords.map((r) => dateKey(r.created_at)));
    const prayed = new Set(groupPrayers.map((p) => dateKey(p.created_at)));

    return Array.from({ length: dayCount }, (_, i) => {
      const date = `${month}-${`${i + 1}`.padStart(2, '0')}`;
      return { date, has_my_record: mine.has(date), has_group_prayer: prayed.has(date) };
    });
  }

  async getDayDetail(groupId: string, date: string) {
    const meId = await this.requireUserId();
    const start = `${date}T00:00:00.000Z`;
    const end = new Date(new Date(start).getTime() + 24 * 60 * 60 * 1000).toISOString();

    const records = this.unwrap(
      await this.db
        .from('records')
        .select(RECORD_SELECT)
        .eq('group_id', groupId)
        .eq('user_id', meId)
        .gte('created_at', start)
        .lt('created_at', end)
        .order('created_at', { ascending: false }),
    ) as any[];

    const prayers = this.unwrap(
      await this.db
        .from('prayers')
        .select(PRAYER_SELECT)
        .eq('group_id', groupId)
        .gte('created_at', start)
        .lt('created_at', end)
        .order('created_at', { ascending: false }),
    ) as any[];

    return {
      myRecords: records.map((r) => this.mapRecord(r, meId)),
      groupPrayers: prayers.map((p) => this.mapPrayer(p, meId)),
    };
  }

  async suggestHashtags(groupId: string, prefix: string): Promise<string[]> {
    // §7 확정: 같은 그룹 내 사용 이력 기반 — 빈도 집계는 RPC 로 위임한다.
    const data = this.unwrap(
      await this.db.rpc('suggest_group_hashtags', {
        p_group_id: groupId,
        p_prefix: prefix.trim(),
        p_limit: 8,
      }),
    ) as { name: string }[] | string[];

    return (data as any[]).map((d) => (typeof d === 'string' ? d : d.name));
  }
}
