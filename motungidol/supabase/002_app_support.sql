-- ============================================================
-- 모퉁이돌 — 앱 연동 보강 마이그레이션 (002)
-- 001_schema.sql (§13 DB 스키마 v1) 적용 후 실행할 것.
--
-- 배경: §13 스키마는 테이블·인덱스·읽기 RLS 설계로는 완결돼 있지만,
-- 실제 클라이언트 앱을 붙이면 아래 세 가지가 막힌다. 이 파일이 그 구멍을 메운다.
--
--   1. 회원가입 → users 프로필 행 생성: users 에 INSERT 정책이 없어 클라이언트가
--      자기 프로필을 만들 수 없다. auth.users 트리거로 서버에서 생성한다.
--   2. 그룹 생성: groups 에 INSERT 정책이 없다. 게다가 그룹 생성과 리더 멤버십
--      추가는 원자적이어야 해서 함수로 묶는 편이 안전하다.
--   3. 코드로 그룹 참여: groups 의 SELECT 정책이 "이미 그 그룹의 멤버"만 허용하므로
--      가입 전에는 초대 코드로 그룹을 찾을 수조차 없다(닭-달걀 문제).
--      SECURITY DEFINER 함수로 코드 조회 + 가입을 서버에서 처리한다.
--
-- 추가로 해시태그 자동완성(§7 확정: 같은 그룹 내 사용 이력 기반)을 위한 집계 함수도 둔다.
-- ============================================================

-- ------------------------------------------------------------
-- 0. 공통: 6자리 초대 코드 생성기
--    혼동하기 쉬운 0/O/1/I 를 제외한 32자 알파벳 사용.
-- ------------------------------------------------------------
create or replace function gen_invite_code()
returns char(6)
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..6 loop
    result := result || substr(alphabet, floor(random() * length(alphabet))::int + 1, 1);
  end loop;
  return result;
end;
$$;

-- ------------------------------------------------------------
-- 1. 회원가입 시 users 프로필 자동 생성
--    display_name 은 가입 시 넘긴 메타데이터를 쓰고, 없으면 이메일 로컬파트로 대체.
-- ------------------------------------------------------------
create or replace function handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      split_part(new.email, '@', 1),
      '이름 없음'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_auth_user();

-- ------------------------------------------------------------
-- 2. 그룹 생성 (코드 자동 발급 + 리더 멤버십 동시 생성)
-- ------------------------------------------------------------
create or replace function create_group(p_name text)
returns table (
  id uuid,
  name text,
  invite_code char(6),
  leader_id uuid,
  created_at timestamptz,
  member_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group_id uuid;
  v_code char(6);
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.';
  end if;

  if coalesce(trim(p_name), '') = '' then
    raise exception '그룹 이름을 입력해주세요.';
  end if;

  -- 코드 충돌 시 재시도 (unique 제약이 최종 방어선)
  loop
    v_code := gen_invite_code();
    exit when not exists (select 1 from groups g where g.invite_code = v_code);
  end loop;

  insert into groups (name, invite_code, leader_id)
  values (trim(p_name), v_code, v_uid)
  returning groups.id into v_group_id;

  insert into group_members (group_id, user_id, role)
  values (v_group_id, v_uid, 'leader');

  return query
    select g.id, g.name, g.invite_code, g.leader_id, g.created_at, 1::bigint
    from groups g
    where g.id = v_group_id;
end;
$$;

-- ------------------------------------------------------------
-- 3. 초대 코드로 그룹 참여 (§3.1)
--    이미 멤버면 가입을 건너뛰고 그룹 정보만 돌려준다 (초대 링크 재클릭 대비).
-- ------------------------------------------------------------
create or replace function join_group_by_code(p_code text)
returns table (
  id uuid,
  name text,
  invite_code char(6),
  leader_id uuid,
  created_at timestamptz,
  member_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group_id uuid;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.';
  end if;

  select g.id into v_group_id
  from groups g
  where g.invite_code = upper(trim(p_code));

  if v_group_id is null then
    raise exception '그 코드에 해당하는 그룹이 없습니다. 코드를 다시 확인해주세요.';
  end if;

  insert into group_members (group_id, user_id, role)
  values (v_group_id, v_uid, 'member')
  on conflict (group_id, user_id) do nothing;

  return query
    select g.id, g.name, g.invite_code, g.leader_id, g.created_at,
           (select count(*) from group_members gm where gm.group_id = g.id)
    from groups g
    where g.id = v_group_id;
end;
$$;

-- ------------------------------------------------------------
-- 4. 초대 코드 재발급 (리더 전용, §3.1)
-- ------------------------------------------------------------
create or replace function regenerate_invite_code(p_group_id uuid)
returns char(6)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code char(6);
begin
  if not exists (
    select 1 from group_members gm
    where gm.group_id = p_group_id and gm.user_id = v_uid and gm.role = 'leader'
  ) then
    raise exception '리더만 코드를 재발급할 수 있습니다.';
  end if;

  loop
    v_code := gen_invite_code();
    exit when not exists (select 1 from groups g where g.invite_code = v_code);
  end loop;

  update groups set invite_code = v_code where id = p_group_id;
  return v_code;
end;
$$;

-- ------------------------------------------------------------
-- 5. 해시태그 자동완성 — 같은 그룹 내 사용 이력 기반 (§7 확정)
--    빈도 내림차순, 동률이면 가나다순.
-- ------------------------------------------------------------
create or replace function suggest_group_hashtags(
  p_group_id uuid,
  p_prefix text default '',
  p_limit int default 8
)
returns table (name text, usage_count bigint)
language sql
stable
security invoker
as $$
  select h.name, count(*) as usage_count
  from record_hashtags rh
  join hashtags h on h.id = rh.hashtag_id
  join records r on r.id = rh.record_id
  where r.group_id = p_group_id
    and (coalesce(p_prefix, '') = '' or h.name ilike p_prefix || '%')
  group by h.name
  order by usage_count desc, h.name asc
  limit p_limit;
$$;

-- ============================================================
-- 5.5. RLS 무한 재귀 수정 (중요)
--
-- 001_schema.sql 의 정책들은 "그룹 멤버인지"를 판정하려고 group_members 를 직접 조회한다.
-- 그런데 group_members 자신의 SELECT 정책도 group_members 를 조회하기 때문에,
-- 일반 사용자 롤로 접근하는 순간 PostgreSQL 이 다음 에러를 낸다.
--
--     ERROR: infinite recursion detected in policy for relation "group_members"
--
-- 같은 이유로 groups / records / prayers 등 group_members 를 참조하는 정책도 전부 함께 막힌다.
-- (superuser 는 RLS 를 우회하므로 psql 로 superuser 스모크 테스트만 하면 이 문제가 드러나지 않는다.
--  실제 앱은 anon/authenticated 롤로 접근하므로 반드시 이 수정이 필요하다.)
--
-- 해결: 멤버십 판정을 SECURITY DEFINER 함수로 빼내 RLS 재귀 고리를 끊는다.
-- 이 함수들은 "호출자가 자기 자신의 멤버십을 확인"하는 것만 하므로 권한 확대는 없다.
-- ============================================================

create or replace function is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from group_members gm
    where gm.group_id = p_group_id and gm.user_id = auth.uid()
  );
$$;

create or replace function is_group_leader(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from group_members gm
    where gm.group_id = p_group_id and gm.user_id = auth.uid() and gm.role = 'leader'
  );
$$;

-- 재귀를 유발하던 정책들을 함수 기반으로 교체한다.
drop policy if exists "groups_select_member" on groups;
create policy "groups_select_member" on groups for select using (is_group_member(groups.id));

drop policy if exists "groups_update_leader" on groups;
create policy "groups_update_leader" on groups for update using (is_group_leader(groups.id));

drop policy if exists "group_members_select_same_group" on group_members;
create policy "group_members_select_same_group" on group_members for select using (
  is_group_member(group_members.group_id)
);

drop policy if exists "records_select_group_member" on records;
create policy "records_select_group_member" on records for select using (
  is_group_member(records.group_id)
);

drop policy if exists "records_insert_self" on records;
create policy "records_insert_self" on records for insert with check (
  user_id = auth.uid() and is_group_member(records.group_id)
);

drop policy if exists "word_details_select" on record_word_details;
create policy "word_details_select" on record_word_details for select using (
  exists (
    select 1 from records r
    where r.id = record_word_details.record_id and is_group_member(r.group_id)
  )
);

drop policy if exists "praise_details_select" on record_praise_details;
create policy "praise_details_select" on record_praise_details for select using (
  exists (
    select 1 from records r
    where r.id = record_praise_details.record_id and is_group_member(r.group_id)
  )
);

drop policy if exists "record_images_select" on record_images;
create policy "record_images_select" on record_images for select using (
  exists (
    select 1 from records r
    where r.id = record_images.record_id and is_group_member(r.group_id)
  )
);

drop policy if exists "record_hashtags_select" on record_hashtags;
create policy "record_hashtags_select" on record_hashtags for select using (
  exists (
    select 1 from records r
    where r.id = record_hashtags.record_id and is_group_member(r.group_id)
  )
);

drop policy if exists "prayers_select_group_member" on prayers;
create policy "prayers_select_group_member" on prayers for select using (
  is_group_member(prayers.group_id)
);

-- 기도 작성은 "본인 소유 + 그 그룹 멤버"까지 확인한다.
-- 001 의 원래 정책은 user_id = auth.uid() 만 봐서, 남의 그룹 기도제목에 글을 넣을 수 있었다.
drop policy if exists "prayers_insert_self" on prayers;
create policy "prayers_insert_self" on prayers for insert with check (
  user_id = auth.uid() and is_group_member(prayers.group_id)
);

drop policy if exists "intercessions_select_group_member" on prayer_intercessions;
create policy "intercessions_select_group_member" on prayer_intercessions for select using (
  exists (
    select 1 from prayers p
    where p.id = prayer_intercessions.prayer_id and is_group_member(p.group_id)
  )
);

drop policy if exists "intercessions_insert_self" on prayer_intercessions;
create policy "intercessions_insert_self" on prayer_intercessions for insert with check (
  user_id = auth.uid()
  and exists (
    select 1 from prayers p
    where p.id = prayer_intercessions.prayer_id and is_group_member(p.group_id)
  )
);

-- ------------------------------------------------------------
-- 6. 001_schema.sql 에서 빠져 있던 삭제 정책 보강
--    기록 삭제 시 상세/이미지/해시태그 연결은 ON DELETE CASCADE 로 지워지지만,
--    사용자가 이미지·해시태그만 개별 수정하는 경우를 위해 DELETE 정책을 추가한다.
-- ------------------------------------------------------------
create policy "record_images_delete_self" on record_images for delete using (
  exists (select 1 from records r where r.id = record_images.record_id and r.user_id = auth.uid())
);

create policy "record_hashtags_delete_self" on record_hashtags for delete using (
  exists (select 1 from records r where r.id = record_hashtags.record_id and r.user_id = auth.uid())
);

create policy "word_details_update_self" on record_word_details for update using (
  exists (select 1 from records r where r.id = record_word_details.record_id and r.user_id = auth.uid())
);

create policy "praise_details_update_self" on record_praise_details for update using (
  exists (select 1 from records r where r.id = record_praise_details.record_id and r.user_id = auth.uid())
);

-- ------------------------------------------------------------
-- 7. records.updated_at 자동 갱신
--    001_schema.sql 이 컬럼만 만들고 갱신 트리거는 두지 않아 항상 생성 시각으로 남는다.
-- ------------------------------------------------------------
create or replace function touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists records_touch_updated_at on records;
create trigger records_touch_updated_at
  before update on records
  for each row execute function touch_updated_at();
