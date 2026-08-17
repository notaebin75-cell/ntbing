-- ============================================================
-- 모퉁이돌 — 데이터베이스 스키마 (v1, 2026-08-16)
-- 대상: Supabase (PostgreSQL)
-- 설계 문서: 모퉁이돌_DB스키마설계.md 참고
-- ============================================================

create extension if not exists "uuid-ossp";
create extension if not exists pg_trgm; -- 해시태그 자동완성용 prefix/유사 검색

-- ------------------------------------------------------------
-- 1. users
-- ------------------------------------------------------------
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. groups
-- ------------------------------------------------------------
create table groups (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  invite_code char(6) not null unique,
  leader_id uuid not null references users(id),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 3. group_members
-- ------------------------------------------------------------
create table group_members (
  id uuid primary key default uuid_generate_v4(),
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create index idx_group_members_user on group_members(user_id);
create index idx_group_members_group on group_members(group_id);

-- ------------------------------------------------------------
-- 4. records (말씀/찬양/묵상 공통 헤더)
-- ------------------------------------------------------------
create table records (
  id uuid primary key default uuid_generate_v4(),
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  type text not null check (type in ('word', 'praise', 'note')),
  content text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_records_group_feed on records(group_id, created_at desc);
create index idx_records_user_calendar on records(user_id, created_at desc);

-- ------------------------------------------------------------
-- 5. record_word_details (type='word' 전용, 1:1)
-- ------------------------------------------------------------
create table record_word_details (
  record_id uuid primary key references records(id) on delete cascade,
  bible_version text not null check (bible_version in ('개역한글', '개역개정')),
  book text not null,
  chapter int not null,
  verse_start int not null,
  verse_end int,
  verse_text text not null
);

-- ------------------------------------------------------------
-- 6. record_praise_details (type='praise' 전용, 1:1)
-- ------------------------------------------------------------
create table record_praise_details (
  record_id uuid primary key references records(id) on delete cascade,
  youtube_video_id text not null,
  title text not null,
  channel_title text,
  thumbnail_url text
);

-- ------------------------------------------------------------
-- 7. record_images (주로 type='note', 1:N)
-- ------------------------------------------------------------
create table record_images (
  id uuid primary key default uuid_generate_v4(),
  record_id uuid not null references records(id) on delete cascade,
  image_url text not null,
  order_index int not null default 0
);

create index idx_record_images_record on record_images(record_id);

-- ------------------------------------------------------------
-- 8. hashtags / record_hashtags (N:M)
-- ------------------------------------------------------------
create table hashtags (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique
);

create index idx_hashtags_name_trgm on hashtags using gin (name gin_trgm_ops);

create table record_hashtags (
  record_id uuid not null references records(id) on delete cascade,
  hashtag_id uuid not null references hashtags(id) on delete cascade,
  primary key (record_id, hashtag_id)
);

create index idx_record_hashtags_hashtag on record_hashtags(hashtag_id);

-- ------------------------------------------------------------
-- 9. prayers (§3.3)
-- ------------------------------------------------------------
create table prayers (
  id uuid primary key default uuid_generate_v4(),
  record_id uuid not null unique references records(id) on delete cascade,
  group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  content text not null,
  status text not null default 'pending' check (status in ('pending', 'answered')),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);

create index idx_prayers_group_status on prayers(group_id, status, created_at desc);

-- ------------------------------------------------------------
-- 10. prayer_intercessions ("함께해요")
-- ------------------------------------------------------------
create table prayer_intercessions (
  id uuid primary key default uuid_generate_v4(),
  prayer_id uuid not null references prayers(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (prayer_id, user_id)
);

create index idx_prayer_intercessions_prayer on prayer_intercessions(prayer_id);

-- ------------------------------------------------------------
-- 11. (2차 확장, §4.1) group_daily_activity / group_milestones
-- ------------------------------------------------------------
create table group_daily_activity (
  group_id uuid not null references groups(id) on delete cascade,
  activity_date date not null,
  record_count int not null default 0,
  primary key (group_id, activity_date)
);

create table group_milestones (
  group_id uuid not null references groups(id) on delete cascade,
  milestone_days int not null,
  achieved_at date,
  primary key (group_id, milestone_days)
);

-- ============================================================
-- Row Level Security
-- ============================================================

alter table users enable row level security;
alter table groups enable row level security;
alter table group_members enable row level security;
alter table records enable row level security;
alter table record_word_details enable row level security;
alter table record_praise_details enable row level security;
alter table record_images enable row level security;
alter table hashtags enable row level security;
alter table record_hashtags enable row level security;
alter table prayers enable row level security;
alter table prayer_intercessions enable row level security;

-- users: 본인 프로필만 수정, 조회는 전체 허용(그룹원 아바타/이름 표시용)
create policy "users_select_all" on users for select using (true);
create policy "users_update_self" on users for update using (id = auth.uid());

-- groups: 그룹 멤버만 조회, 리더만 수정(코드 재발급 등)
create policy "groups_select_member" on groups for select using (
  exists (select 1 from group_members gm where gm.group_id = groups.id and gm.user_id = auth.uid())
);
create policy "groups_update_leader" on groups for update using (
  exists (select 1 from group_members gm where gm.group_id = groups.id and gm.user_id = auth.uid() and gm.role = 'leader')
);

-- group_members: 같은 그룹 멤버만 조회, 본인 행만 가입(INSERT)
create policy "group_members_select_same_group" on group_members for select using (
  exists (select 1 from group_members gm2 where gm2.group_id = group_members.group_id and gm2.user_id = auth.uid())
);
create policy "group_members_insert_self" on group_members for insert with check (
  user_id = auth.uid()
);

-- records: 그룹 멤버만 조회, 본인 기록만 작성/수정/삭제
create policy "records_select_group_member" on records for select using (
  exists (select 1 from group_members gm where gm.group_id = records.group_id and gm.user_id = auth.uid())
);
create policy "records_insert_self" on records for insert with check (
  user_id = auth.uid()
  and exists (select 1 from group_members gm where gm.group_id = records.group_id and gm.user_id = auth.uid())
);
create policy "records_update_self" on records for update using (user_id = auth.uid());
create policy "records_delete_self" on records for delete using (user_id = auth.uid());

-- record_word_details / record_praise_details / record_images / record_hashtags:
-- records를 통해 그룹 멤버십을 확인 (records 자체 RLS를 재사용)
create policy "word_details_select" on record_word_details for select using (
  exists (select 1 from records r join group_members gm on gm.group_id = r.group_id
          where r.id = record_word_details.record_id and gm.user_id = auth.uid())
);
create policy "word_details_insert_self" on record_word_details for insert with check (
  exists (select 1 from records r where r.id = record_word_details.record_id and r.user_id = auth.uid())
);

create policy "praise_details_select" on record_praise_details for select using (
  exists (select 1 from records r join group_members gm on gm.group_id = r.group_id
          where r.id = record_praise_details.record_id and gm.user_id = auth.uid())
);
create policy "praise_details_insert_self" on record_praise_details for insert with check (
  exists (select 1 from records r where r.id = record_praise_details.record_id and r.user_id = auth.uid())
);

create policy "record_images_select" on record_images for select using (
  exists (select 1 from records r join group_members gm on gm.group_id = r.group_id
          where r.id = record_images.record_id and gm.user_id = auth.uid())
);
create policy "record_images_insert_self" on record_images for insert with check (
  exists (select 1 from records r where r.id = record_images.record_id and r.user_id = auth.uid())
);

create policy "hashtags_select_all" on hashtags for select using (true);
create policy "hashtags_insert_authenticated" on hashtags for insert with check (auth.uid() is not null);

create policy "record_hashtags_select" on record_hashtags for select using (
  exists (select 1 from records r join group_members gm on gm.group_id = r.group_id
          where r.id = record_hashtags.record_id and gm.user_id = auth.uid())
);
create policy "record_hashtags_insert_self" on record_hashtags for insert with check (
  exists (select 1 from records r where r.id = record_hashtags.record_id and r.user_id = auth.uid())
);

-- prayers: 그룹 멤버만 조회, 작성자만 수정(응답 완료 처리 등)
create policy "prayers_select_group_member" on prayers for select using (
  exists (select 1 from group_members gm where gm.group_id = prayers.group_id and gm.user_id = auth.uid())
);
create policy "prayers_insert_self" on prayers for insert with check (user_id = auth.uid());
create policy "prayers_update_self" on prayers for update using (user_id = auth.uid());

-- prayer_intercessions: 그룹 멤버 누구나 본인 이름으로 참여/취소, 조회는 그룹 멤버 전체
create policy "intercessions_select_group_member" on prayer_intercessions for select using (
  exists (
    select 1 from prayers p join group_members gm on gm.group_id = p.group_id
    where p.id = prayer_intercessions.prayer_id and gm.user_id = auth.uid()
  )
);
create policy "intercessions_insert_self" on prayer_intercessions for insert with check (
  user_id = auth.uid()
  and exists (
    select 1 from prayers p join group_members gm on gm.group_id = p.group_id
    where p.id = prayer_intercessions.prayer_id and gm.user_id = auth.uid()
  )
);
create policy "intercessions_delete_self" on prayer_intercessions for delete using (user_id = auth.uid());
