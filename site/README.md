# 웹사이트 표준 기본틀 (site/)

> ⚠️ **이 폴더는 템플릿입니다. 고객사 내용을 여기에 쓰지 마세요.**
> 새 사이트는 저장소 루트에서 `./new-site.sh <슬러그> "상호명"` 을 실행해
> `clients/<슬러그>/` 에 복제본을 만든 뒤, 그 안에서 작업합니다.
> 자세한 규칙은 [CLAUDE.md](../CLAUDE.md) 를 보세요.

앞으로 만드는 **모든 웹사이트의 출발점**이 되는 기반 골격입니다.
빌드 도구·의존성 없이 정적 파일만으로 동작하므로, 어떤 호스팅(카페24,
가비아, Netlify, Vercel, GitHub Pages 등)에도 그대로 올릴 수 있습니다.

이번 단계 범위는 **디자인 토큰 / 공통 레이아웃 / SEO·메타·기본 설정**까지입니다.
히어로·가격표·FAQ·문의 폼 같은 개별 섹션은 요구사항 확정 후 다음 단계에서
추가합니다. 현재 `index.html` 본문의 섹션들은 내비게이션과 스크롤 동작을
확인하기 위한 자리표시자입니다.

---

## 1. 로컬에서 열기

절대경로(`/assets/...`)를 쓰므로 파일을 더블클릭하지 말고 정적 서버로 여세요.

```bash
cd site
./run.sh            # http://localhost:4173
./run.sh serve 8080 # 포트 지정
./run.sh seo        # 메타 태그 · robots.txt · sitemap.xml 재생성
./run.sh check      # 배포 전 설정 점검
./run.sh preview    # 공유용 단일 HTML 파일 (preview.html)
```

`preview` 는 CSS·JS 를 본문에 끼워 넣어 **파일 하나로** 만듭니다. 고객사에
시안을 보낼 때처럼 파일 하나만 전달해야 하거나, 외부 요청이 막힌 곳에 올릴
때 씁니다. 이름을 바꾸려면 `./run.sh preview out.html --title "하늘카페 시안"`.
실제 배포는 원본 구조 그대로 올리세요 — 파일이 나뉘어 있어야 브라우저 캐시가
듣습니다.

> 코드가 왜 이렇게 쓰였는지 처음부터 따라가려면 **[docs/LEARN.md](docs/LEARN.md)**
> 를 보세요. 로딩 순서·캐스케이드·디자인 토큰 원리와 실습 과제 8개,
> 그리고 이 프로젝트에서 실제로 잡은 버그 3건의 원인 분석이 들어 있습니다.

## 2. 새 고객사 세팅 순서

먼저 저장소 루트에서 복제본을 만듭니다.

```bash
./new-site.sh haneul-cafe "하늘카페"   # → clients/haneul-cafe/
cd clients/haneul-cafe
```

그다음 복제본 안에서 아래 순서로 채웁니다.

| 순서 | 파일 | 할 일 |
| --- | --- | --- |
| 1 | `assets/js/site.config.js` | 상호·슬로건·설명·도메인·연락처·사업자정보·메뉴 항목 입력 |
| 2 | `assets/css/tokens.css` | 고객사 CI 색상, 폰트, 모서리 반경 등 조정 |
| 3 | `assets/img/` | `favicon.svg`, `og-image.png`, `apple-touch-icon.png`, `icon-192/512.png` 교체 |
| 4 | `node tools/build-seo.mjs` | 메타 태그·`robots.txt`·`sitemap.xml` 재생성 |

브랜드 색만 빠르게 바꿔 시안을 보여줄 때는 `site.config.js` 의
`brandColor` 에 HEX 한 값만 넣으면 됩니다. 10단계 색상 스케일이 런타임에
자동 계산되어 `tokens.css` 기본값을 덮어씁니다. 최종 확정 시에는
`tokens.css` 에 직접 반영하는 편이 좋습니다(첫 페인트 시 색 전환 없음).

## 3. 파일 구조

```
site/
├─ run.sh                     실행 · SEO 재생성 · 점검 진입점
├─ index.html                 메인 페이지 (헤더 + 자리표시 섹션 + 푸터)
├─ site.webmanifest           PWA / 홈화면 추가용 메타
├─ robots.txt                 ← 자동 생성
├─ sitemap.xml                ← 자동 생성
├─ assets/
│  ├─ css/
│  │  ├─ tokens.css           디자인 토큰 (색·타이포·간격·그림자·레이아웃)
│  │  ├─ base.css             리셋 + 기본 타이포 + 접근성 기본값
│  │  ├─ layout.css           컨테이너·그리드·헤더·모바일 드로어·푸터
│  │  └─ components.css       버튼·카드·뱃지·테마 토글·본문(prose)
│  ├─ js/
│  │  ├─ site.config.js       ★ 고객사별 설정값 (여기만 수정)
│  │  ├─ config.js            설정값을 메타 태그·본문·푸터에 주입
│  │  ├─ theme.js             라이트/다크 토글
│  │  └─ nav.js               모바일 드로어·헤더 스크롤·현재 섹션 표시
│  └─ img/                    파비콘·OG 이미지·앱 아이콘
├─ docs/
│  └─ LEARN.md                학습 가이드 (원리 설명 + 실습 과제)
└─ tools/
   └─ build-seo.mjs           메타 블록 / robots.txt / sitemap.xml 생성
```

## 4. 디자인 토큰

색상은 **원시값(`--brand-500`, `--neutral-700` …)** 과 **의미 토큰
(`--bg`, `--text`, `--accent`, `--border` …)** 두 층으로 나뉩니다.
화면을 만들 때는 항상 의미 토큰만 쓰세요. 그래야 다크 모드가 자동으로
따라옵니다.

```css
/* O */  background: var(--bg-raised);  color: var(--text-muted);
/* X */  background: #fff;              color: var(--neutral-600);
```

다크 모드는 세 가지 상태로 동작합니다.

- 저장된 선택 없음 → OS 설정(`prefers-color-scheme`)을 따름
- 헤더의 토글을 누름 → `html[data-theme]` 에 고정되고 `localStorage` 에 저장

깜빡임 방지를 위해 초기 테마 적용은 `index.html` `<head>` 의 인라인
스크립트가 담당합니다. 이 스크립트는 CSS보다 먼저 실행되어야 하므로
위치를 옮기지 마세요.

## 5. 레이아웃 프리미티브

| 클래스 | 용도 |
| --- | --- |
| `.container` / `.container--narrow` | 최대 폭 + 좌우 여백 |
| `.section` / `.section--subtle` | 섹션 상하 여백 / 배경 대비 |
| `.grid` `.grid--2/3/4` | 자동 반응형 그리드 (`--grid-min` 으로 조정) |
| `.split` | 좌우 2단, 좁아지면 자동 1단 |
| `.stack` | 자식 요소 세로 간격 (`--stack-gap`) |
| `.cluster` | 가로 나열 + 줄바꿈 (`--cluster-gap`) |

## 6. 설정값을 HTML에 꽂는 방법

```html
<span data-site="contact.phone"></span>   <!-- 텍스트 치환 -->
<a data-site-href="contact.email"></a>    <!-- mailto:/tel: 자동 처리 -->
<span data-year></span>                   <!-- 현재 연도 -->
<nav data-nav></nav>                      <!-- 메뉴 자동 생성 -->
<div data-footer-columns></div>           <!-- 푸터 링크 칼럼 자동 생성 -->
```

설정값이 비어 있으면 텍스트는 그대로 두고, 링크는 목록 항목째 숨깁니다.
따라서 쓰지 않는 연락처·SNS 항목은 `""` 로 비워 두면 됩니다.

## 7. SEO

- 크롤러가 JS 실행 없이 읽는 정적 메타 태그는 `index.html` 의
  `<!-- seo:start --> ~ <!-- seo:end -->` 블록에 들어 있습니다.
  **직접 고치지 말고** `site.config.js` 를 고친 뒤 아래를 실행하세요.

  ```bash
  node tools/build-seo.mjs
  ```

- `robots.txt`, `sitemap.xml` 도 같은 명령으로 생성됩니다.
  `sitemap.xml` 은 `site/` 안의 `.html` 파일을 자동으로 수집합니다.
- 구조화 데이터(JSON-LD)는 `config.js` 가 런타임에 삽입합니다.
  업종에 따라 `schema.type` 을 `LocalBusiness` / `Organization` /
  `ProfessionalService` 중에서 고르세요.
- **공개 전에는 `seo.noindex: true`** 로 두면 색인이 차단되고 사이트맵도
  생성되지 않습니다. 오픈 시점에 `false` 로 바꾸고 다시 실행하세요.
- 하위 페이지(`terms.html` 등)의 메타 태그는 페이지마다 내용이 다르므로
  자동 생성 대상이 아닙니다. 직접 작성하세요.

## 8. 배포 전 체크리스트

- [ ] `site.config.js` 의 `url` 을 실제 도메인으로 교체
- [ ] `seo.noindex` 를 `false` 로
- [ ] 파비콘 / OG 이미지 실제 이미지로 교체 (OG는 1200×630)
- [ ] `node tools/build-seo.mjs` 재실행
- [ ] Search Console · 네이버 서치어드바이저 소유 확인 코드 입력
- [ ] `analytics.gaMeasurementId` 입력 (사용하는 경우)
- [ ] 사업자등록번호·대표자명 등 푸터 고지 확인
- [ ] 이용약관 / 개인정보처리방침 페이지 작성 (푸터에서 링크 중)
