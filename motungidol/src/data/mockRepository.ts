import type { Repository } from './repository';
import type {
  CalendarDay,
  CreateRecordInput,
  FeedRecord,
  Group,
  GroupSummary,
  PrayerWithIntercession,
  User,
} from './types';

/**
 * 인메모리 목 구현.
 *
 * Supabase 프로젝트/자격증명 없이도 앱 전체 플로우(그룹 선택 → 피드 → 기록 → 기도 →
 * 기도 수첩 → 캘린더)를 실제로 눌러보며 확인할 수 있게 하는 용도다.
 * 시드 데이터는 Nocturne 프로토타입에 나오던 그룹/기록 구성을 그대로 따랐다.
 *
 * 앱을 껐다 켜면 초기화된다 — 영속성이 필요하면 Supabase 어댑터를 쓴다.
 */

const nowIso = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10);

/** 그룹 초대 코드: 혼동하기 쉬운 0/O/1/I 를 제외한 6자리 (§3.1) */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeInviteCode = () =>
  Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');

const daysAgo = (n: number, hour = 9) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const toDateKey = (iso: string) => {
  const d = new Date(iso);
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

interface PrayerRow {
  id: string;
  record_id: string;
  group_id: string;
  user_id: string;
  content: string;
  status: 'pending' | 'answered';
  created_at: string;
  answered_at: string | null;
  intercessor_ids: string[];
}

interface RecordRow extends Omit<FeedRecord, 'author' | 'prayer'> {}

export class MockRepository implements Repository {
  private users: User[] = [
    { id: 'u1', display_name: '노태빈', avatar_url: null },
    { id: 'u2', display_name: '김은혜', avatar_url: null },
    { id: 'u3', display_name: '박성실', avatar_url: null },
    { id: 'u4', display_name: '이소망', avatar_url: null },
  ];

  private me = 'u1';

  private groups: Group[] = [
    { id: 'g1', name: '청년부 1셀', invite_code: 'K7M2QX', leader_id: 'u1', created_at: daysAgo(40) },
    { id: 'g2', name: '수요셀모임', invite_code: 'B4RT9P', leader_id: 'u2', created_at: daysAgo(30) },
    { id: 'g3', name: '새가족반', invite_code: 'N8HJ3C', leader_id: 'u3', created_at: daysAgo(12) },
  ];

  private memberships: { group_id: string; user_id: string }[] = [
    { group_id: 'g1', user_id: 'u1' },
    { group_id: 'g1', user_id: 'u2' },
    { group_id: 'g1', user_id: 'u3' },
    { group_id: 'g1', user_id: 'u4' },
    { group_id: 'g2', user_id: 'u1' },
    { group_id: 'g2', user_id: 'u2' },
    { group_id: 'g2', user_id: 'u3' },
    { group_id: 'g3', user_id: 'u3' },
    { group_id: 'g3', user_id: 'u4' },
  ];

  private records: RecordRow[] = [
    {
      id: 'r1',
      group_id: 'g1',
      user_id: 'u2',
      type: 'word',
      content: '메마른 마음에도 하나님은 여전히 일하고 계신다는 걸 다시 붙들게 되는 아침.',
      created_at: daysAgo(0, 7),
      hashtags: ['감사', '회복'],
      images: [],
      word: {
        bible_version: '개역한글',
        book: '시편',
        chapter: 23,
        verse_start: 1,
        verse_end: 3,
        verse_text:
          '여호와는 나의 목자시니 내가 부족함이 없으리로다 그가 나를 푸른 초장에 누이시며 쉴만한 물 가으로 인도하시는도다 내 영혼을 소생시키시고 자기 이름을 위하여 의의 길로 인도하시는도다',
      },
      praise: null,
    },
    {
      id: 'r2',
      group_id: 'g1',
      user_id: 'u3',
      type: 'praise',
      content: '출근길에 계속 듣고 있어요. 가사 한 줄 한 줄이 기도가 되네요.',
      created_at: daysAgo(0, 8),
      hashtags: ['찬양'],
      images: [],
      word: null,
      praise: {
        youtube_video_id: 'dQw4w9WgXcQ',
        title: '주 은혜임을',
        channel_title: '마커스워십',
        thumbnail_url: null,
      },
    },
    {
      id: 'r3',
      group_id: 'g1',
      user_id: 'u1',
      type: 'note',
      content:
        '오늘은 특별한 일 없이 지나간 하루. 그런데 그 평범함이 감사하다는 생각이 문득 들었다.',
      created_at: daysAgo(1, 21),
      hashtags: ['일상', '감사'],
      images: [],
      word: null,
      praise: null,
    },
    {
      id: 'r4',
      group_id: 'g1',
      user_id: 'u4',
      type: 'word',
      content: '"염려" 라는 단어에 오래 머물렀다.',
      created_at: daysAgo(3, 22),
      hashtags: ['말씀'],
      images: [],
      word: {
        bible_version: '개역한글',
        book: '마태복음',
        chapter: 6,
        verse_start: 34,
        verse_end: null,
        verse_text:
          '그러므로 내일 일을 위하여 염려하지 말라 내일 일은 내일 염려할 것이요 한 날 괴로움은 그 날에 족하니라',
      },
      praise: null,
    },
    {
      id: 'r5',
      group_id: 'g2',
      user_id: 'u2',
      type: 'note',
      content: '수요 모임 나눔 정리. 각자 한 주간 붙든 말씀을 나눴다.',
      created_at: daysAgo(2, 20),
      hashtags: ['모임'],
      images: [],
      word: null,
      praise: null,
    },
  ];

  private prayers: PrayerRow[] = [
    {
      id: 'p1',
      record_id: 'r1',
      group_id: 'g1',
      user_id: 'u2',
      content: '이번 주 면접 앞두고 마음이 흔들리지 않도록 기도해주세요.',
      status: 'pending',
      created_at: daysAgo(0, 7),
      answered_at: null,
      intercessor_ids: ['u1', 'u3'],
    },
    {
      id: 'p2',
      record_id: 'r3',
      group_id: 'g1',
      user_id: 'u1',
      content: '가족들과의 관계가 회복되기를.',
      status: 'pending',
      created_at: daysAgo(1, 21),
      answered_at: null,
      intercessor_ids: ['u4'],
    },
    {
      id: 'p3',
      record_id: 'r4',
      group_id: 'g1',
      user_id: 'u4',
      content: '건강검진 결과 잘 나오도록 기도 부탁드려요.',
      status: 'answered',
      created_at: daysAgo(3, 22),
      answered_at: daysAgo(1, 10),
      intercessor_ids: ['u1', 'u2', 'u3'],
    },
  ];

  // ---------------------------------------------------------------- helpers

  private user(id: string): User {
    return this.users.find((u) => u.id === id) ?? { id, display_name: '알 수 없음', avatar_url: null };
  }

  private groupSummary(g: Group): GroupSummary {
    return { ...g, member_count: this.memberships.filter((m) => m.group_id === g.id).length };
  }

  private hydratePrayer(p: PrayerRow): PrayerWithIntercession {
    const { intercessor_ids, ...rest } = p;
    return {
      ...rest,
      author: this.user(p.user_id),
      intercessors: intercessor_ids.map((id) => this.user(id)),
      joined_by_me: intercessor_ids.includes(this.me),
    };
  }

  private hydrateRecord(r: RecordRow): FeedRecord {
    const prayer = this.prayers.find((p) => p.record_id === r.id);
    return {
      ...r,
      author: this.user(r.user_id),
      prayer: prayer ? this.hydratePrayer(prayer) : null,
    };
  }

  private requirePrayer(prayerId: string): PrayerRow {
    const p = this.prayers.find((x) => x.id === prayerId);
    if (!p) throw new Error('기도 제목을 찾을 수 없습니다.');
    return p;
  }

  // ------------------------------------------------------------------- API

  async getCurrentUser(): Promise<User> {
    return this.user(this.me);
  }

  async updateDisplayName(displayName: string): Promise<User> {
    const trimmed = displayName.trim();
    if (!trimmed) throw new Error('닉네임을 입력해주세요.');
    const user = this.users.find((u) => u.id === this.me);
    if (!user) throw new Error('사용자를 찾을 수 없습니다.');
    user.display_name = trimmed;
    return { ...user };
  }

  async listMyGroups(): Promise<GroupSummary[]> {
    const myGroupIds = this.memberships.filter((m) => m.user_id === this.me).map((m) => m.group_id);
    return this.groups.filter((g) => myGroupIds.includes(g.id)).map((g) => this.groupSummary(g));
  }

  async joinGroupByCode(code: string): Promise<GroupSummary> {
    const normalized = code.trim().toUpperCase();
    const group = this.groups.find((g) => g.invite_code === normalized);
    if (!group) throw new Error('그 코드에 해당하는 그룹이 없습니다. 코드를 다시 확인해주세요.');
    const already = this.memberships.some((m) => m.group_id === group.id && m.user_id === this.me);
    if (!already) this.memberships.push({ group_id: group.id, user_id: this.me });
    return this.groupSummary(group);
  }

  async createGroup(name: string): Promise<GroupSummary> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error('그룹 이름을 입력해주세요.');
    let code = makeInviteCode();
    while (this.groups.some((g) => g.invite_code === code)) code = makeInviteCode();
    const group: Group = {
      id: `g${uid()}`,
      name: trimmed,
      invite_code: code,
      leader_id: this.me,
      created_at: nowIso(),
    };
    this.groups.push(group);
    this.memberships.push({ group_id: group.id, user_id: this.me });
    return this.groupSummary(group);
  }

  async getGroup(groupId: string): Promise<GroupSummary> {
    const g = this.groups.find((x) => x.id === groupId);
    if (!g) throw new Error('그룹을 찾을 수 없습니다.');
    return this.groupSummary(g);
  }

  async regenerateInviteCode(groupId: string): Promise<string> {
    const g = this.groups.find((x) => x.id === groupId);
    if (!g) throw new Error('그룹을 찾을 수 없습니다.');
    if (g.leader_id !== this.me) throw new Error('리더만 코드를 재발급할 수 있습니다.');
    let code = makeInviteCode();
    while (this.groups.some((x) => x.invite_code === code)) code = makeInviteCode();
    g.invite_code = code;
    return code;
  }

  async listFeed(groupId: string): Promise<FeedRecord[]> {
    return this.records
      .filter((r) => r.group_id === groupId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((r) => this.hydrateRecord(r));
  }

  async createRecord(input: CreateRecordInput): Promise<FeedRecord> {
    const row: RecordRow = {
      id: `r${uid()}`,
      group_id: input.group_id,
      user_id: this.me,
      type: input.type,
      content: input.content,
      created_at: nowIso(),
      hashtags: input.hashtags ?? [],
      images: input.images ?? [],
      word: input.word ?? null,
      praise: input.praise ?? null,
    };
    this.records.push(row);
    return this.hydrateRecord(row);
  }

  async addPrayer(recordId: string, content: string): Promise<PrayerWithIntercession> {
    const record = this.records.find((r) => r.id === recordId);
    if (!record) throw new Error('기록을 찾을 수 없습니다.');
    const row: PrayerRow = {
      id: `p${uid()}`,
      record_id: recordId,
      group_id: record.group_id,
      user_id: this.me,
      content: content.trim(),
      status: 'pending',
      created_at: nowIso(),
      answered_at: null,
      intercessor_ids: [],
    };
    this.prayers.push(row);
    return this.hydratePrayer(row);
  }

  async toggleIntercession(prayerId: string): Promise<PrayerWithIntercession> {
    const p = this.requirePrayer(prayerId);
    p.intercessor_ids = p.intercessor_ids.includes(this.me)
      ? p.intercessor_ids.filter((id) => id !== this.me)
      : [...p.intercessor_ids, this.me];
    return this.hydratePrayer(p);
  }

  async setPrayerAnswered(prayerId: string, answered: boolean): Promise<PrayerWithIntercession> {
    const p = this.requirePrayer(prayerId);
    if (p.user_id !== this.me) throw new Error('작성자만 상태를 바꿀 수 있습니다.');
    p.status = answered ? 'answered' : 'pending';
    p.answered_at = answered ? nowIso() : null;
    return this.hydratePrayer(p);
  }

  async listPrayers(groupId: string, scope: 'mine' | 'group'): Promise<PrayerWithIntercession[]> {
    return this.prayers
      .filter((p) => p.group_id === groupId)
      .filter((p) => (scope === 'mine' ? p.user_id === this.me : p.status === 'pending'))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((p) => this.hydratePrayer(p));
  }

  async listCalendar(groupId: string, month: string): Promise<CalendarDay[]> {
    const myDates = new Set(
      this.records
        .filter((r) => r.group_id === groupId && r.user_id === this.me)
        .map((r) => toDateKey(r.created_at)),
    );
    const prayerDates = new Set(
      this.prayers.filter((p) => p.group_id === groupId).map((p) => toDateKey(p.created_at)),
    );

    const [year, mon] = month.split('-').map(Number);
    const dayCount = new Date(year, mon, 0).getDate();
    return Array.from({ length: dayCount }, (_, i) => {
      const date = `${month}-${`${i + 1}`.padStart(2, '0')}`;
      return {
        date,
        has_my_record: myDates.has(date),
        has_group_prayer: prayerDates.has(date),
      };
    });
  }

  async getDayDetail(groupId: string, date: string) {
    return {
      myRecords: this.records
        .filter(
          (r) => r.group_id === groupId && r.user_id === this.me && toDateKey(r.created_at) === date,
        )
        .map((r) => this.hydrateRecord(r)),
      groupPrayers: this.prayers
        .filter((p) => p.group_id === groupId && toDateKey(p.created_at) === date)
        .map((p) => this.hydratePrayer(p)),
    };
  }

  async suggestHashtags(groupId: string, prefix: string): Promise<string[]> {
    // §7 확정: 같은 그룹 내 사용 이력 기반. 사용 빈도가 높은 순으로 정렬한다.
    const counts = new Map<string, number>();
    for (const r of this.records) {
      if (r.group_id !== groupId) continue;
      for (const tag of r.hashtags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    const q = prefix.trim().toLowerCase();
    return [...counts.entries()]
      .filter(([tag]) => (q ? tag.toLowerCase().startsWith(q) : true))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([tag]) => tag);
  }
}
