import type {
  CalendarDay,
  CreateRecordInput,
  FeedRecord,
  GroupSummary,
  PrayerWithIntercession,
  User,
} from './types';

/**
 * 데이터 접근 인터페이스.
 *
 * 화면은 이 인터페이스에만 의존하고, 실제 구현은 두 가지다:
 *  - MockRepository     — 인메모리 시드 데이터. Supabase 프로젝트 없이도 앱 전체가 동작한다.
 *  - SupabaseRepository — §13 스키마가 적용된 실제 Supabase 프로젝트에 붙는다.
 *
 * 어느 쪽을 쓸지는 src/data/index.ts 가 환경변수 유무로 자동 판별한다.
 */
export interface Repository {
  /** 현재 로그인 사용자 */
  getCurrentUser(): Promise<User>;

  /** 내 닉네임(표시 이름) 변경 — 그룹원들에게 이 이름으로 보인다 */
  updateDisplayName(displayName: string): Promise<User>;

  /** ① 그룹 선택 — 내가 속한 그룹 목록 */
  listMyGroups(): Promise<GroupSummary[]>;

  /** ② 그룹 참여 — 6자리 초대 코드로 가입 (§3.1) */
  joinGroupByCode(code: string): Promise<GroupSummary>;

  /** 그룹 생성 — 6자리 코드 자동 발급 */
  createGroup(name: string): Promise<GroupSummary>;

  getGroup(groupId: string): Promise<GroupSummary>;

  /** 리더 전용: 초대 코드 재발급 (§3.1) */
  regenerateInviteCode(groupId: string): Promise<string>;

  /** ③ 그룹 피드 — 최신순 */
  listFeed(groupId: string): Promise<FeedRecord[]>;

  /** ⑤⑥⑦ 기록 작성 */
  createRecord(input: CreateRecordInput): Promise<FeedRecord>;

  /** ⑧ 기도 제목 추가 (선택, 스킵 가능 — §3.3) */
  addPrayer(recordId: string, content: string): Promise<PrayerWithIntercession>;

  /** [함께해요] 토글 — 이미 참여 중이면 취소 (§3.3) */
  toggleIntercession(prayerId: string): Promise<PrayerWithIntercession>;

  /** 기도 [응답 완료] 상태 전환 — 작성자 본인만 */
  setPrayerAnswered(prayerId: string, answered: boolean): Promise<PrayerWithIntercession>;

  /** ⑨ 기도 수첩 — scope 'mine': 내 기도 전체 / 'group': 그룹 전체의 미응답 기도 */
  listPrayers(groupId: string, scope: 'mine' | 'group'): Promise<PrayerWithIntercession[]>;

  /** ⑩ 캘린더 — 해당 월(YYYY-MM)의 날짜별 이중 레이어 정보 */
  listCalendar(groupId: string, month: string): Promise<CalendarDay[]>;

  /** 캘린더 날짜 상세 — 내 기록 + 그룹 기도제목 */
  getDayDetail(
    groupId: string,
    date: string,
  ): Promise<{ myRecords: FeedRecord[]; groupPrayers: PrayerWithIntercession[] }>;

  /** 해시태그 자동완성 — §7 확정: 같은 그룹 내 사용 이력 기반 */
  suggestHashtags(groupId: string, prefix: string): Promise<string[]>;
}
