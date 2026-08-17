# 모퉁이돌 — 앱 (MVP)

신앙 라이프 로그 서비스 「모퉁이돌」의 모바일 앱 구현체.
기획안(§1~§13)의 **로드맵 2단계 — 프론트엔드 골조 구축 및 API 연동**에 해당한다.

기획 문서·와이어프레임·DB 스키마 원본은 별도 저장소
[`notaebin75-cell/motungidol`](https://github.com/notaebin75-cell/motungidol) 에 있다.

## 지금 바로 실행하기

```bash
npm install
npm run web      # 브라우저에서 확인 (가장 빠름)
npm run ios      # 또는 npm run android
```

**Supabase 계정이나 API 키 없이도 바로 돌아간다.** 환경변수가 없으면 인메모리 데모
데이터로 동작하며(그룹 3개, 기록·기도제목 시드 포함), 화면 상단에 "데모 데이터로 실행 중"
배지가 뜬다. 실제 서버 연동은 아래 "Supabase 연결" 참고.

## 구현 범위 (기획안 §3 MVP)

| # | 화면 | 파일 | 상태 |
|---|---|---|---|
| ① | 그룹 선택 | `app/index.tsx` | 완료 |
| ② | 그룹 참여 (초대 링크 / 6자리 코드) | `app/join.tsx` | 완료 |
| ③ | 그룹 피드 홈 | `app/g/[groupId]/(tabs)/index.tsx` | 완료 |
| ④ | 기록 유형 선택 | `app/g/[groupId]/(tabs)/record.tsx` | 완료 |
| ⑤ | 말씀 기록 에디터 | `app/g/[groupId]/editor/[type].tsx` | 완료 |
| ⑥ | 찬양 기록 에디터 | 〃 | 완료 |
| ⑦ | 묵상/일상 에디터 (사진 최대 3장·해시태그) | 〃 | 완료 |
| ⑧ | 기도 제목 입력 (선택, 스킵 가능) | `app/g/[groupId]/pray.tsx` | 완료 |
| ⑨ | 기도 수첩 (내 기도 / 우리 그룹 토글) | `app/g/[groupId]/(tabs)/prayers.tsx` | 완료 |
| ⑩ | 캘린더 (이중 레이어) | `app/g/[groupId]/(tabs)/calendar.tsx` | 완료 |
| + | 날짜 상세 · 그룹 설정(코드 재발급) | `day/[date].tsx`, `settings.tsx` | 완료 |
| + | 로그인 / 회원가입 | `app/login.tsx` | 완료 |
| + | 계정 · 보안 (닉네임 변경, 비밀번호 변경, 기기별 로그아웃) | `app/account.tsx` | 완료 |

§4 2차 확장(그룹 동반 기록 / 빛·등불 연출)은 기획대로 MVP 범위 밖이라 넣지 않았다.
DB 스키마에는 집계 테이블(`group_daily_activity`, `group_milestones`)이 이미 준비돼 있다.

## 구조

```
app/                     expo-router 라우트 (파일 = 화면)
  _layout.tsx            루트 스택 + AuthGate (로그인 여부로 라우팅 강제)
  login.tsx              로그인 / 회원가입 — Supabase 미설정(데모 모드)이면 아예 오지 않는다
  index.tsx              ① 그룹 선택      — 하단 탭 없음
  join.tsx               ② 그룹 참여      — 하단 탭 없음
  g/[groupId]/
    _layout.tsx          그룹 스택 + groupId 컨텍스트 제공
    (tabs)/              ③④⑨⑩ — 하단 4탭은 그룹 진입 후에만 노출 (§8 확정)
    editor/[type].tsx    ⑤⑥⑦ — 탭 밖에 둬서 작성 중 이탈을 막는다
    pray.tsx             ⑧
src/
  theme/tokens.ts        색·간격·타이포 토큰 (화면은 여기서만 색을 가져온다)
  components/            Card·Badge·Avatar·Button 등 공용 UI, 피드 카드
  data/                  타입 · Repository 인터페이스 · Supabase/목 어댑터
  features/bible/        개역한글 조회 (책 메타데이터 + 참조 파서 + 로더)
  features/youtube/      YouTube Data API v3 검색
  lib/authContext.tsx    인증 상태 (세션 추적 + 로그아웃)
supabase/                001 스키마(원본) + 002 앱 연동 보강 마이그레이션
docs/bible-data.md       성경 전체 본문 준비 절차
```

### 데이터 계층을 두 구현으로 나눈 이유

화면은 `src/data/repository.ts` 인터페이스에만 의존한다. 실제 구현은 두 가지다.

- **MockRepository** — 인메모리. 자격증명 없이 전체 플로우를 눌러볼 수 있게 한다.
- **SupabaseRepository** — §13 스키마에 붙는 실제 구현.

`src/data/index.ts` 가 환경변수 유무로 자동 선택하므로 화면 코드는 어느 쪽인지 모른다.

## 인증

`app/login.tsx` + `src/lib/authContext.tsx`. 이메일/비밀번호 로그인·회원가입만 지원한다
(소셜 로그인은 없음).

- **데모 모드(Supabase 미설정)에서는 로그인 화면이 아예 안 나온다.** 인증 상태가 항상
  signed-in 으로 고정돼 있어 기존과 똑같이 바로 그룹 선택으로 들어간다 — 회귀 없음.
- **Supabase 가 설정된 경우**: 세션이 없으면 `app/_layout.tsx` 의 `AuthGate` 가 무슨 화면에
  있든 `/login` 으로 돌려보낸다. 로그인/회원가입에 성공하면 자동으로 그룹 선택으로 넘어간다.
- 회원가입 시 넘긴 이름은 `auth.signUp` 의 `options.data.display_name` 으로 전달되고,
  `002_app_support.sql` 의 `handle_new_auth_user` 트리거가 이 값으로 `users` 프로필을
  자동 생성한다.
- **주의**: Supabase 프로젝트 기본값은 이메일 확인(Confirm email)이 켜져 있다. 켜진 채로
  회원가입하면 이메일의 링크를 눌러야 로그인이 된다 — 로컬 개발 중 빠르게 반복하려면
  Supabase 대시보드 `Authentication > Providers > Email` 에서 꺼두는 것을 권한다.

### 계정 · 보안 (`app/account.tsx`)

그룹 선택 화면(①)의 "계정 · 보안" 링크로 들어간다. 데모 모드에서도 보인다 — 아래
닉네임 변경은 Repository 로만 동작해서 실제 Supabase 연결 없이도 쓸 수 있기 때문이다.

- **닉네임 변경** — 데모/실제 모드 둘 다 동작. `Repository.updateDisplayName()` 을 통해
  `users.display_name` 을 바꾼다(RLS 는 001 스키마의 `users_update_self` 정책이 이미
  허용하고 있어 추가 마이그레이션이 필요 없었다). 저장 후 그룹 선택 화면으로 돌아가면
  헤더 인사말과 아바타 이니셜에 바로 반영된다(`useFocusEffect` 로 재조회).
  - **다른 그룹원에게도 반영됨** — `records`/`prayers`/`prayer_intercessions` 등 어디에도
    작성 시점의 이름을 복사해 저장하지 않는다. `user_id` 로만 참조하고, 조회할 때마다
    `users` 테이블을 조인해 그 시점의 최신 이름을 가져온다. 그래서 과거에 쓴 기록·기도의
    작성자 이름도 자동으로 최신 닉네임을 따라간다 — 별도 전파 로직이 필요 없다.
    다만 이건 "다음에 화면을 새로 불러올 때" 반영되는 것이고, 다른 기기에서 지금 열어둔
    화면에 실시간으로 뜨는 건 아니다(그러려면 Supabase Realtime 구독이 필요 — 위 "다음
    단계 후보" 4번).
- 아래 두 기능은 **Supabase 가 연결된 경우에만** 보인다(데모 모드에는 안내 문구만 표시) —
  비밀번호도 로그인 세션도 데모 모드에는 실체가 없기 때문.
  - **비밀번호 변경** — 현재 비밀번호를 다시 입력해 본인 확인(재인증)을 거친 뒤에만 바꿀 수
    있다. 로그인된 세션만으로 바로 바꾸게 하면, 잠금 안 된 채 방치된 기기에서 계정을 통째로
    빼앗길 수 있기 때문.
  - **다른 기기에서 모두 로그아웃** — `auth.signOut({ scope: 'others' })`. 지금 쓰는 이
    기기는 그대로 로그인 상태를 유지한 채, 다른 기기들의 로그인만 서버에서 무효화한다.
  - **이 기기에서 로그아웃** — `auth.signOut({ scope: 'local' })`.

    ⚠️ **버그 수정 기록**: supabase-js 는 `signOut()` 을 옵션 없이 호출하면 기본값이
    `scope: 'global'` 이다 — 즉 아무 설정 없이 만든 "로그아웃" 버튼은 이 기기뿐 아니라
    **그 계정으로 로그인된 모든 기기를 동시에 로그아웃**시켜 버린다. 처음 인증 화면을 만들
    때 이걸 놓쳐서 넣었었고, 계정 보안 기능을 추가하면서 공식 문서를 다시 보다가 발견해
    `{ scope: 'local' }` 을 명시하는 것으로 고쳤다. Supabase 앱을 만들 때 흔히 놓치는
    지점이라 기록해둔다.

## Supabase 연결

⚠️ 이 저장소를 만든 클라우드 세션은 아웃바운드 정책상 `supabase.com`/`*.supabase.co` 자체가
막혀 있어(egress 화이트리스트 방식), 프로젝트 생성도 실제 연결 검증도 그 세션 안에서는
불가능했다. 아래 절차는 **로컬 환경(직접 사용하는 컴퓨터)** 에서 진행해야 한다.

1. [supabase.com](https://supabase.com) 에서 프로젝트 생성
2. SQL Editor 에서 **순서대로** 실행
   - `supabase/001_schema.sql` (§13 스키마 원본)
   - `supabase/002_app_support.sql` (**필수** — 아래 참고)
3. (선택, 로컬 개발 편의용) `Authentication > Providers > Email` 에서 Confirm email 끄기
4. `.env.example` 를 `.env` 로 복사하고 프로젝트의 URL / anon key 입력
   (Supabase 대시보드 `Settings > API` 에서 확인)
5. 앱 재시작 — 로그인 화면이 뜨면 연결된 것 (데모 배지가 사라지고 회원가입부터 하면 된다)

### 002 마이그레이션이 반드시 필요한 이유

§13 스키마만으로는 앱이 동작하지 않는다. 실제로 붙여보며 확인한 문제들이다.

1. **RLS 무한 재귀 (치명적)** — `group_members` 의 SELECT 정책이 `group_members` 자신을
   조회해서, 일반 사용자 롤로 접근하는 순간
   `infinite recursion detected in policy for relation "group_members"` 로 전부 막힌다.
   `groups` / `records` / `prayers` 정책도 같은 이유로 연쇄적으로 막힌다.
   → 멤버십 판정을 `is_group_member()` SECURITY DEFINER 함수로 빼내 재귀를 끊었다.
   (superuser 는 RLS 를 우회하므로 psql superuser 테스트에서는 드러나지 않는다.)
2. **그룹 생성 불가** — `groups` 에 INSERT 정책이 없다. → `create_group()` RPC
3. **코드로 그룹 참여 불가** — `groups` SELECT 정책이 "이미 멤버인 그룹"만 허용해서,
   가입 전에는 초대 코드로 그룹을 찾을 수조차 없다(닭-달걀). → `join_group_by_code()` RPC
4. **회원가입 시 프로필 미생성** — `users` 에 INSERT 정책이 없다. → `auth.users` 트리거
5. **기도 권한 구멍** — 원래 `prayers` INSERT 정책은 `user_id = auth.uid()` 만 확인해서
   남의 그룹에 기도제목을 넣을 수 있었다. → 그룹 멤버십 확인 추가
6. `records.updated_at` 자동 갱신 트리거, 일부 DELETE/UPDATE 정책 보강

## 성경 본문

§7 확정대로 외부 API 없이 **개역한글 전문(66권 31,103절)을 앱에 내장**했다 —
`assets/bible/krv.json` (4.4MB). 오프라인에서 동작하고 API 할당량·장애 영향이 없다.

- 출처: [laisiangtho/bible](https://github.com/laisiangtho/bible) (MIT) 의 `json/88.json`
- 저작권: 개역한글판은 보호기간 만료. 단 **성명표시·동일성유지** 의무가 남으므로 본문을
  임의로 고치지 말 것 — 자세한 내용은 [`assets/bible/README.md`](assets/bible/README.md)
- 검증: 66권·장 수가 `books.ts` 와 정확히 일치(누락·중복 0건), 요 3:16 "저를/멸망치",
  창 1:3 "가라사대" 로 개역개정이 아닌 개역한글임을 확인
- 재생성·교체 절차: [`docs/bible-data.md`](docs/bible-data.md) (`npm run build:bible`)

정식 출시 시 개역개정 전환(§4.2)에 대비해, 기록 저장 시 **본문 스냅샷**을 함께 남기므로
나중에 역본을 바꿔도 과거 기록의 인용문이 뒤바뀌지 않는다.

## 찬양 검색

`EXPO_PUBLIC_YOUTUBE_API_KEY` 가 있으면 YouTube Data API v3 로 검색하고, 없으면 예시 목록으로
동작한다. 무료 할당량이 하루 10,000 유닛이고 search.list 가 호출당 100 유닛이라
(하루 약 100회) 에디터에 400ms 디바운스와 검색어 캐시를 넣어 두었다.

## 검증 상태

- `npm run typecheck` — 통과
- Expo 웹 + Playwright 로 전체 플로우 실행 확인: 그룹 선택 → 피드 → [함께해요] 토글 →
  기록 유형 선택 → 말씀 검색·인용 → 저장 → 기도 제목 입력 → 피드 반영 → 기도 수첩 →
  캘린더 이중 레이어. 콘솔 에러 없음.
- 성경 데이터: 66권 31,103절 적재 확인, 임의 구절 조회 및 에디터 인용 동작 확인.
- `supabase/001+002` — PostgreSQL 16 에 실제 적용 후 스모크 테스트 통과.
  일반 사용자 롤로 RLS 격리도 확인: 그룹 외부인은 남의 그룹 기록·기도가 0건으로 보이고,
  남의 그룹에 INSERT 를 시도하면 정책이 거부한다.
- 인증 게이트: 가짜 Supabase 환경변수(네트워크 요청 없이 로컬 세션 유무만 확인하는 경로)로
  두 가지를 확인함 — ① 데모 모드는 회귀 없이 로그인 화면을 건너뛴다 ② Supabase 설정 시
  세션이 없으면 자동으로 `/login` 으로 이동하고, 로그인/회원가입 폼·모드 전환이 정상 렌더링된다.
- 계정 · 보안 화면: 닉네임 변경은 데모 모드에서 실제로 끝까지 실행해 확인함 —
  "노태빈" → "은혜자매" 로 바꿔 저장한 뒤 그룹 선택 화면으로 돌아가서 헤더 인사말·아바타
  이니셜에 즉시 반영되는 것까지 확인(콘솔 에러 없음). 비밀번호 변경·기기별 로그아웃 등
  Supabase 전용 섹션은 데모 모드에서 숨겨지고 안내 문구만 뜨는 것을 확인했고, 화면 자체는
  AuthGate 를 임시로 우회해 렌더링 확인(콘솔 에러 없음) 후 정확히 원상복구함 — 실제
  Supabase 세션으로 제출까지 되는지는 위와 같은 이유로 로컬 확인 필요.
- 닉네임 변경이 다른 화면·다른 사람이 쓴 기록에도 반영되는지 확인함 — 시드 데이터 중
  "노태빈" 이 작성한 묵상 기록이 있는 그룹 피드를 먼저 열어 이름을 확인해두고, 닉네임을
  "테스트닉네임" 으로 바꾼 뒤 같은 피드로 돌아가 그 기록의 작성자 이름과 아바타 이니셜이
  전부 새 닉네임으로 바뀌는 것을 확인(기도 수첩에서도 동일하게 확인, 콘솔 에러 없음).
- **미검증**: 실제 Supabase 프로젝트로 회원가입/로그인 전체 흐름(이 환경에서는
  `supabase.com`/`*.supabase.co` 아웃바운드 자체가 막혀 있어 네트워크 호출을 동반하는
  검증이 불가능했음 — 위 "Supabase 연결" 절차대로 로컬에서 직접 확인 필요), iOS/Android
  네이티브 빌드(웹으로만 확인), YouTube 실제 API 호출(키 없음).

## 다음 단계 후보

1. ~~인증 화면~~ — 완료 (`app/login.tsx`, 위 "인증" 참고)
2. 실제 Supabase 프로젝트에 연결해 로그인·데이터 흐름 전체를 로컬에서 검증
   (이 환경에서는 네트워크 정책상 확인 불가 — 위 "Supabase 연결" 절차 참고)
3. 이미지 업로드를 Supabase Storage 로 연결 (지금은 로컬 URI 를 그대로 들고 있다)
4. 실시간 피드 (Supabase Realtime 구독)
5. 말씀 검색 UX 보강 — 지금은 "요한복음 3:16" 참조 입력 방식이다. 본문 키워드 검색이나
   장 단위 브라우징이 필요하면 추가
6. §4.1 그룹 동반 기록 + 빛/등불 연출
