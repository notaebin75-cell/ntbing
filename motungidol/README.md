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

§4 2차 확장(그룹 동반 기록 / 빛·등불 연출)은 기획대로 MVP 범위 밖이라 넣지 않았다.
DB 스키마에는 집계 테이블(`group_daily_activity`, `group_milestones`)이 이미 준비돼 있다.

## 구조

```
app/                     expo-router 라우트 (파일 = 화면)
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
supabase/                001 스키마(원본) + 002 앱 연동 보강 마이그레이션
docs/bible-data.md       성경 전체 본문 준비 절차
```

### 데이터 계층을 두 구현으로 나눈 이유

화면은 `src/data/repository.ts` 인터페이스에만 의존한다. 실제 구현은 두 가지다.

- **MockRepository** — 인메모리. 자격증명 없이 전체 플로우를 눌러볼 수 있게 한다.
- **SupabaseRepository** — §13 스키마에 붙는 실제 구현.

`src/data/index.ts` 가 환경변수 유무로 자동 선택하므로 화면 코드는 어느 쪽인지 모른다.

## Supabase 연결

1. Supabase 프로젝트 생성
2. SQL Editor 에서 **순서대로** 실행
   - `supabase/001_schema.sql` (§13 스키마 원본)
   - `supabase/002_app_support.sql` (**필수** — 아래 참고)
3. `.env.example` 를 `.env` 로 복사하고 URL / anon key 입력
4. 앱 재시작 — "데모 데이터" 배지가 사라지면 연결된 것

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
- **미검증**: 실제 Supabase 프로젝트 연동(이 환경에 프로젝트가 없음), iOS/Android 네이티브
  빌드(웹으로만 확인), YouTube 실제 API 호출(키 없음).

## 다음 단계 후보

1. 인증 화면 (이메일/소셜 로그인) — 현재 데이터 계층은 로그인된 사용자를 전제로 한다
2. 실제 Supabase 프로젝트에 연결해 어댑터 동작 확인
3. 이미지 업로드를 Supabase Storage 로 연결 (지금은 로컬 URI 를 그대로 들고 있다)
4. 실시간 피드 (Supabase Realtime 구독)
5. 말씀 검색 UX 보강 — 지금은 "요한복음 3:16" 참조 입력 방식이다. 본문 키워드 검색이나
   장 단위 브라우징이 필요하면 추가
6. §4.1 그룹 동반 기록 + 빛/등불 연출
