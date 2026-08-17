/**
 * 도메인 타입 — schema/모퉁이돌_schema.sql (§13 DB 스키마 v1)과 1:1 대응.
 * 컬럼명은 DB의 snake_case를 그대로 유지해 Supabase 응답을 변환 없이 쓸 수 있게 한다.
 */

export type RecordType = 'word' | 'praise' | 'note';
export type BibleVersion = '개역한글' | '개역개정';
export type PrayerStatus = 'pending' | 'answered';
export type MemberRole = 'leader' | 'member';

export interface User {
  id: string;
  display_name: string;
  avatar_url: string | null;
}

export interface Group {
  id: string;
  name: string;
  invite_code: string;
  leader_id: string;
  created_at: string;
}

/** 그룹 선택 화면(①)에서 쓰는 그룹 + 멤버 수 */
export interface GroupSummary extends Group {
  member_count: number;
}

export interface WordDetails {
  bible_version: BibleVersion;
  book: string;
  chapter: number;
  verse_start: number;
  verse_end: number | null;
  /** 인용 시점의 본문 스냅샷 — 역본 전환(§4.2) 후에도 과거 기록이 변하지 않도록 저장 */
  verse_text: string;
}

export interface PraiseDetails {
  youtube_video_id: string;
  title: string;
  channel_title: string | null;
  thumbnail_url: string | null;
}

export interface Prayer {
  id: string;
  record_id: string;
  group_id: string;
  user_id: string;
  content: string;
  status: PrayerStatus;
  created_at: string;
  answered_at: string | null;
}

/** 피드/기도 화면에서 함께 쓰이는 중보 참여 정보 */
export interface PrayerWithIntercession extends Prayer {
  author: User;
  intercessors: User[];
  /** 현재 로그인 사용자가 [함께해요]를 눌렀는지 */
  joined_by_me: boolean;
}

/** 피드 카드 한 장에 필요한 모든 정보 (records + 유형별 상세 + 해시태그 + 기도) */
export interface FeedRecord {
  id: string;
  group_id: string;
  user_id: string;
  type: RecordType;
  content: string | null;
  created_at: string;
  author: User;
  hashtags: string[];
  images: string[];
  word: WordDetails | null;
  praise: PraiseDetails | null;
  prayer: PrayerWithIntercession | null;
}

/** 기록 작성 입력 — 유형별 상세는 해당 유형일 때만 채운다 */
export interface CreateRecordInput {
  group_id: string;
  type: RecordType;
  content: string | null;
  hashtags?: string[];
  /** §3.2 확정: 최대 3장 (앱 레벨 검증) */
  images?: string[];
  word?: WordDetails;
  praise?: PraiseDetails;
}

/** 캘린더 한 칸(§3.4 이중 레이어) */
export interface CalendarDay {
  /** YYYY-MM-DD */
  date: string;
  /** ① 내가 그날 기록했는지 */
  has_my_record: boolean;
  /** ② 그날 그룹원 중 기도제목을 나눈 사람이 있는지 */
  has_group_prayer: boolean;
}

/** §3.2 확정: 이미지 첨부 최대 3장 */
export const MAX_IMAGES = 3;
