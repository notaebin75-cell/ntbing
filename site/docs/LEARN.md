# 웹사이트 베이스 학습 가이드

이 폴더의 코드가 **왜 그렇게 쓰여 있는지**를 따라가는 문서입니다.
README 가 "어떻게 쓰나"라면, 이 문서는 "왜 이렇게 만들었나"입니다.

- 대상: HTML/CSS 를 조금 써 봤고, JS 는 읽을 수 있는 정도
- 방식: 각 장마다 **읽기 → 직접 바꿔 보기 → 원복** 순서
- 소요: 1장~5장 약 2시간, 6장~7장 약 2시간

> 실습 중에는 파일을 마음껏 망가뜨려도 됩니다.
> `git checkout -- site/` 하면 언제든 원래대로 돌아옵니다.

---

## 1장. 실행해 보기

```bash
cd site
./run.sh          # 로컬 서버 (http://localhost:4173)
./run.sh seo      # 메타 태그 · robots.txt · sitemap.xml 재생성
./run.sh check    # 배포 전 점검
```

### 1-1. 왜 파일을 더블클릭하면 안 되나

직접 확인해 보세요. `index.html` 을 파인더/탐색기에서 더블클릭하면
주소창이 `file:///.../index.html` 이 되고, **스타일이 하나도 먹지 않은
맨몸 HTML** 이 나옵니다.

원인은 `index.html` 이 이렇게 쓰기 때문입니다.

```html
<link rel="stylesheet" href="/assets/css/tokens.css" />
```

맨 앞의 `/` 는 "사이트 루트 기준"이라는 뜻입니다.

| 주소 | `/assets/...` 가 가리키는 곳 |
| --- | --- |
| `http://localhost:4173/` | `site/assets/...` ✅ |
| `file:///home/user/ntbing/site/index.html` | `file:///assets/...` ❌ (디스크 최상단) |

절대경로를 쓰는 이유는 **하위 페이지 때문**입니다. 나중에
`/blog/post.html` 같은 페이지가 생겨도 `../assets/` 로 고칠 필요 없이
같은 경로가 그대로 동작합니다.

### 1-2. `run.sh` 읽어 보기

스크립트 맨 위 세 줄이 핵심입니다.

```bash
set -euo pipefail
```

| 옵션 | 의미 | 없으면 생기는 일 |
| --- | --- | --- |
| `-e` | 명령이 실패하면 즉시 중단 | 앞 단계가 실패했는데 뒷 단계가 태연히 실행됨 |
| `-u` | 정의 안 된 변수 사용 시 에러 | 오타 난 변수명이 빈 문자열로 조용히 통과 |
| `-o pipefail` | 파이프 중간 실패도 감지 | `a \| b` 에서 `a` 가 죽어도 성공으로 보임 |

그다음:

```bash
SITE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SITE_DIR"
```

`BASH_SOURCE[0]` 은 실행 중인 스크립트 자신의 경로입니다. 이 두 줄 덕분에
어느 디렉터리에서 `../site/run.sh` 로 불러도 항상 `site/` 를 기준으로
동작합니다. 스크립트를 쓸 때 거의 항상 넣게 되는 관용구입니다.

**해 보기** — `./run.sh 아무거나` 를 실행해 보세요. 알 수 없는 명령을
알려주고 종료 코드 1 을 반환합니다 (`echo $?` 로 확인).

---

## 2장. 브라우저가 이 페이지를 여는 순서

가장 중요한 장입니다. 6장의 버그 두 개가 전부 여기서 나옵니다.

```mermaid
flowchart TD
    A["HTML 파싱 시작"] --> B["&lt;head&gt; 인라인 스크립트<br/>테마 즉시 적용"]
    B --> C["CSS 4개 로드<br/>(렌더 차단)"]
    C --> D["site.config.js → config.js<br/>(defer 없음 = 여기서 즉시 실행)"]
    D --> E["메타 태그 · JSON-LD 주입<br/>DOMContentLoaded 리스너 등록"]
    E --> F["&lt;body&gt; 파싱"]
    F --> G["theme.js · nav.js 실행<br/>(defer = 파싱 끝난 뒤)"]
    G --> H["DOMContentLoaded 발생"]
    H --> I["config.js: 메뉴 · 푸터 생성"]
    I --> J["site:config-applied 이벤트"]
    J --> K["nav.js: 드로어 · 스크롤스파이 초기화"]
```

여기서 반드시 기억할 것: **`defer` 스크립트는 `DOMContentLoaded` 보다
먼저 실행됩니다.** `G` 가 `H` 보다 위에 있는 게 그 뜻입니다.

### 2-1. 테마 스크립트는 왜 인라인이고 왜 맨 위인가

```html
<script>
  (function () {
    try {
      var saved = localStorage.getItem("site-theme");
      if (saved === "light" || saved === "dark") {
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch (error) {}
  })();
</script>
```

다크 모드를 쓰는 사용자가 페이지를 열 때, 이 코드가 CSS보다 **먼저**
`<html data-theme="dark">` 를 붙여 놓아야 합니다. 안 그러면 흰 화면이
한 프레임 번쩍인 뒤 어두워집니다. 이걸 **FOUC**(Flash of Unstyled
Content)라고 부릅니다.

외부 파일로 빼면 네트워크 왕복이 한 번 더 생겨서 번쩍임이 돌아옵니다.
그래서 이 코드만은 인라인으로 둡니다.

`try/catch` 는 시크릿 모드나 쿠키 차단 환경에서 `localStorage` 접근이
예외를 던지기 때문입니다. 여기서 예외가 터지면 **뒤따르는 모든 스크립트가
멈춥니다.**

**해 보기** — 이 `<script>` 블록을 `</body>` 직전으로 옮기고,
다크 모드 상태에서 새로고침해 보세요. 흰 화면 번쩍임이 보입니다.

### 2-2. `config.js` 는 왜 `defer` 가 아닌가

```html
<script src="/assets/js/site.config.js"></script>   <!-- defer 없음 -->
<script src="/assets/js/config.js"></script>        <!-- defer 없음 -->
<script src="/assets/js/theme.js" defer></script>
<script src="/assets/js/nav.js" defer></script>
```

`config.js` 는 두 가지 일을 합니다.

1. **첫 페인트 전에** 끝나야 하는 일 — 메타 태그, `brandColor` 색상 주입
2. DOM 이 다 만들어진 **뒤에** 해야 하는 일 — 메뉴·푸터 생성

1번 때문에 `defer` 를 붙이지 않았고, 2번은 파일 안에서 이렇게 처리합니다.

```js
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initDom);
} else {
  initDom();
}
```

`readyState` 는 `"loading"` → `"interactive"` → `"complete"` 로 바뀝니다.
`config.js` 가 `<head>` 에서 실행될 때는 아직 `"loading"` 이므로 리스너를
등록하는 쪽으로 갑니다.

---

## 3장. CSS 4개 파일과 캐스케이드

```html
<link rel="stylesheet" href="/assets/css/tokens.css" />
<link rel="stylesheet" href="/assets/css/base.css" />
<link rel="stylesheet" href="/assets/css/layout.css" />
<link rel="stylesheet" href="/assets/css/components.css" />
```

이 순서는 취향이 아니라 규칙입니다. **명시도(specificity)가 같으면 나중에
쓰인 규칙이 이깁니다.**

| 파일 | 역할 | 다루는 것 |
| --- | --- | --- |
| `tokens.css` | 값 | 변수만. 눈에 보이는 규칙은 거의 없음 |
| `base.css` | 요소 기본값 | `body`, `h1`, `a` 처럼 태그 선택자 |
| `layout.css` | 구조 | `.container`, `.grid`, `.site-header` |
| `components.css` | 부품 | `.btn`, `.card`, `.badge` |

아래로 갈수록 **구체적**이고 **덮어써야 하는 쪽**입니다. 예를 들어
`base.css` 는 모든 `a` 에 밑줄 색을 주지만, `components.css` 의
`.btn` 은 그걸 덮어써야 합니다. 순서가 반대면 버튼에 밑줄이 남습니다.

**해 보기** — `index.html` 에서 `components.css` 줄을 `base.css` 위로
옮기고 새로고침해 보세요. 헤더의 "상담 문의" 버튼 모양이 무너집니다.
원인을 개발자도구 `Elements → Styles` 에서 확인해 보세요. 덮어써진 규칙에
취소선이 그어져 있습니다.

---

## 4장. 디자인 토큰이 2계층인 이유

`tokens.css` 를 열면 색이 두 덩어리로 나뉘어 있습니다.

```css
/* 1층 — 원시값(primitive): "이 색이 무슨 색인가" */
--brand-600: #2049d6;
--neutral-900: #161a26;

/* 2층 — 의미 토큰(semantic): "이 색을 어디에 쓰는가" */
--text: var(--neutral-900);
--accent: var(--brand-600);
--border: var(--neutral-200);
```

화면을 만들 때는 **2층만** 씁니다.

```css
/* O */  color: var(--text-muted);   background: var(--bg-raised);
/* X */  color: var(--neutral-600);  background: #fff;
```

왜 이렇게 하냐면, 다크 모드가 **2층 값만 바꿔치기**해서 구현되기
때문입니다.

```css
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: var(--neutral-950);   /* 흰색 → 거의 검정 */
    --text: var(--neutral-50);  /* 검정 → 거의 흰색 */
  }
}
```

`--bg` 만 쓴 화면은 이 한 블록으로 전부 다크 모드가 됩니다. 반대로
`#fff` 를 직접 쓴 곳은 다크 모드에서 흰 채로 남아 눈을 찌릅니다.

### 4-1. 다크 모드가 3상태인 이유

| 상태 | `localStorage` | `html` 속성 | 동작 |
| --- | --- | --- | --- |
| 자동 (기본) | 없음 | 없음 | OS 설정을 따름 |
| 라이트 고정 | `"light"` | `data-theme="light"` | OS 가 다크여도 밝게 |
| 다크 고정 | `"dark"` | `data-theme="dark"` | OS 가 라이트여도 어둡게 |

그래서 CSS 에 다크 팔레트가 **두 번** 나옵니다.

```css
/* 1) 시스템이 다크 — 단, 사용자가 라이트로 고정한 경우는 제외 */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { ... }
}

/* 2) 사용자가 다크로 고정 — 시스템 설정과 무관하게 항상 이김 */
:root[data-theme="dark"] { ... }
```

`:not([data-theme="light"])` 가 없으면, OS 가 다크인 사용자는 라이트
버튼을 눌러도 다크로 되돌아갑니다. **직접 확인해 보세요** — 이 부분을
지우고 OS 다크 모드에서 라이트 토글을 눌러 보면 재현됩니다.

`theme.js` 의 `persist` 인자도 같은 맥락입니다.

```js
apply(effectiveTheme(), false);  // 첫 적용 — 저장하지 않음 (자동 상태 유지)
apply("dark", true);             // 버튼 클릭 — 저장 (고정 상태로 전환)
```

첫 적용에서 저장해 버리면, 한 번 방문한 것만으로 "자동" 상태가 사라져
이후 OS 설정을 바꿔도 따라오지 않게 됩니다.

**해 보기** — 콘솔에서 `localStorage.removeItem("site-theme")` 후
새로고침하면 자동 상태로 돌아갑니다.

---

## 5장. JS 4개 파일 읽기

### 5-1. `site.config.js` — 왜 JSON 이 아닌가

`site.config.json` 이 더 자연스러워 보이지만 두 가지 문제가 있습니다.

1. JSON 을 읽으려면 `fetch` 가 필요한데, `file://` 에서는 막힙니다
2. **JSON 에는 주석을 쓸 수 없습니다**

이 파일은 나중에 고객사 담당자나 다른 작업자가 열어 볼 파일이라,
"이 값이 어디에 쓰이는지" 주석이 붙어 있는 쪽이 훨씬 낫습니다.
그래서 전역 객체를 정의하는 평범한 JS 파일로 두었습니다.

```js
window.SITE_CONFIG = { ... };
```

재미있는 건 `tools/build-seo.mjs` 가 **같은 파일을 Node 에서도** 읽는다는
점입니다. Node 에는 `window` 가 없으니 흉내를 냅니다.

```js
const scope = {};
new Function("window", source)(scope);   // scope.SITE_CONFIG 에 담김
```

브라우저용 파일 하나를 빌드 스크립트가 그대로 재사용하는 구조입니다.

### 5-2. `config.js` — 설정을 DOM 에 꽂기

핵심은 점 표기 경로를 값으로 바꾸는 작은 함수입니다.

```js
function get(path) {
  return path.split(".").reduce(function (acc, key) {
    return acc == null ? undefined : acc[key];
  }, config);
}
// get("contact.email") → config.contact.email
```

`acc == null` 은 `null` 과 `undefined` 를 **둘 다** 잡습니다
(`===` 가 아니라 `==` 를 의도적으로 쓴 드문 경우입니다). 중간 경로가
없어도 에러 대신 `undefined` 가 나옵니다.

HTML 쪽은 이렇게 표시만 해 둡니다.

```html
<span data-site="contact.phone"></span>
<a data-site-href="contact.email"></a>
```

`data-site-href` 는 경로 이름을 보고 링크 종류를 자동으로 정합니다.

```js
if (/email$/i.test(path))      el.href = "mailto:" + value;
else if (/phone$/i.test(path)) el.href = "tel:" + value.replace(/[^\d+]/g, "");
```

전화번호에서 `[^\d+]` 로 하이픈을 지우는 이유는 `tel:` 스킴이 숫자와 `+`
만 안전하게 받기 때문입니다 (`02-0000-0000` → `tel:0200000000`).

값이 비어 있으면 항목째 숨깁니다. 쓰지 않는 SNS 를 `""` 로 두면 알아서
사라지는 게 이 코드 덕분입니다.

```js
if (!isFilled(value)) {
  (el.closest("li") || el).hidden = true;
  return;
}
```

### 5-3. `nav.js` — 스크롤 처리 두 가지

**rAF 스로틀링.** 스크롤 이벤트는 1초에 수십~수백 번 발생합니다. 매번
DOM 을 만지면 버벅입니다.

```js
var ticking = false;
window.addEventListener("scroll", function () {
  if (ticking) return;              // 이미 예약돼 있으면 무시
  ticking = true;
  window.requestAnimationFrame(function () {
    update();
    ticking = false;
  });
}, { passive: true });
```

`requestAnimationFrame` 은 "다음 화면 그리기 직전에 한 번" 실행합니다.
초당 수백 번 오는 이벤트를 **화면 주사율(보통 60번)로 줄이는** 관용구입니다.

`{ passive: true }` 는 "이 리스너는 `preventDefault()` 를 부르지 않는다"는
약속입니다. 브라우저가 스크롤을 기다리지 않고 바로 처리할 수 있어
모바일에서 체감 차이가 큽니다.

**현재 섹션 판정.** IntersectionObserver 로 "화면에 보이는 섹션 집합"을
관리하고, 그중 하나를 고릅니다.

```js
var line = (header ? header.offsetHeight : 64) + 16;  // 헤더 아래 기준선
var current = null;
candidates.forEach(function (entry) {
  if (entry.section.getBoundingClientRect().top <= line) current = entry;
});
if (!current) current = candidates[0];
```

`candidates` 는 문서 순서대로이므로, 반복문이 끝나면 `current` 에는
**기준선을 지난 것 중 가장 마지막** 섹션이 남습니다. "지금 헤더 바로
아래에 있는 섹션"이라는 직관과 일치합니다.

---

## 6장. 사례 연구 — 실제로 잡은 버그 3개

이 프로젝트를 만들면서 실제로 만난 버그들입니다. 셋 다 **문법 오류가
아니라 브라우저 동작 모델을 몰라서** 생긴 종류라, 그대로 학습 재료가
됩니다.

### 사례 1. `backdrop-filter` 가 `position: fixed` 자손을 가둔다

**증상** — 모바일에서 햄버거 버튼을 누르면 드로어가 화면 오른쪽 전체를
덮어야 하는데, 헤더 높이(65px)만큼만 나오고 잘렸습니다.

**코드** — 드로어는 이렇게 되어 있었습니다.

```css
.nav { position: fixed; top: 0; right: 0; bottom: 0; }
```

`position: fixed` 는 **뷰포트 기준**이니 화면 전체 높이여야 정상입니다.

**원인** — 헤더에 이게 있었습니다.

```css
.site-header { backdrop-filter: saturate(180%) blur(12px); }
```

`transform`, `filter`, `backdrop-filter`, `perspective`, `will-change` 등이
걸린 요소는 **자손의 `position: fixed` 기준(containing block)이 뷰포트가
아니라 그 요소 자신이 됩니다.** 드로어는 `.nav` → `.site-header` 의
자손이므로 헤더 상자 안에 갇힌 것입니다.

**해결** — 블러가 필요한 건 데스크톱 헤더뿐이고, 드로어는 모바일에만
있으니 둘을 분리했습니다.

```css
.site-header { background-color: var(--bg); }   /* 모바일: 불투명 */

@media (min-width: 861px) {                     /* 데스크톱에서만 블러 */
  .site-header {
    background-color: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: saturate(180%) blur(12px);
  }
}
```

**교훈** — `position: fixed` 가 이상하게 동작하면 조상 중에
`transform`/`filter` 계열이 있는지 먼저 의심하세요. 개발자도구
`Elements → Computed` 에서 조상을 하나씩 올라가며 확인하면 빨리 찾습니다.

### 사례 2. 자손은 조상보다 위로 올라갈 수 없다

**증상** — 사례 1 을 고치니 드로어는 제대로 나오는데, 이번엔 **닫기(X)
버튼이 드로어 흰 배경에 덮여** 보이지 않았습니다.

**첫 시도 (실패)** — 헤더를 드로어 위로 올리면 될 것 같았습니다.

```css
.site-header { z-index: 201; }   /* 드로어는 200 */
```

그런데 안 됐습니다. `document.elementFromPoint(360, 32)` 로 찍어 보니
여전히 `nav` 가 나왔습니다.

**원인** — `.nav`(드로어)는 `.site-header` 의 **자손**입니다.
`z-index` 를 가진 헤더는 **쌓임 맥락(stacking context)** 을 만들고,
그 안의 모든 자손은 그 맥락 **내부에서만** 순서를 다툽니다.
헤더의 `z-index: 201` 은 헤더 **덩어리 전체**를 형제들 사이에서 올릴 뿐,
자기 자손을 자기 배경 아래로 내리지는 못합니다.

```
[헤더 덩어리 z:201]        ← 이 덩어리가 통째로 이동
   ├─ 헤더 배경
   ├─ 로고 · 버튼
   └─ 드로어 z:200         ← 덩어리 안에서는 항상 배경보다 위
```

**해결** — 두 군데를 함께 손봐야 했습니다.

```css
@media (max-width: 860px) {
  .site-header        { z-index: calc(var(--z-drawer) + 1); }  /* 백드롭 위로 */
  .site-header__actions {
    position: relative;                                        /* z-index 는 */
    z-index: calc(var(--z-drawer) + 1);                        /* static 에 안 먹음 */
  }
}
```

① 헤더 덩어리를 백드롭(199) 위로 올리고,
② 그 안에서 버튼 묶음을 드로어(200) 위로 올립니다.

**교훈** — `z-index` 가 안 먹으면 숫자를 키우지 말고 **쌓임 맥락의 경계가
어디인지**를 보세요. 그리고 `z-index` 는 `position: static` 인 요소에는
적용되지 않습니다 (그래서 `position: relative` 가 붙어 있습니다).

크롬 개발자도구의 **Layers** 패널을 열면 쌓임 구조를 3D 로 볼 수 있습니다.

### 사례 3. `defer` 는 `DOMContentLoaded` 보다 먼저 실행된다

**증상** — 스크롤해도 현재 섹션 메뉴가 강조되지 않았습니다. 에러도 없고,
`nav.js` 코드도 맞아 보였습니다.

**원인** — 2장의 타임라인이 답입니다.

```
config.js (defer 없음, head)  → DOMContentLoaded 리스너 등록
nav.js    (defer)             → 즉시 실행 ← ❗ 메뉴가 아직 없음
DOMContentLoaded              → config.js 가 이제서야 메뉴 생성
```

`nav.js` 는 `readyState !== "loading"` 이라 곧바로 초기화했는데, 그 시점에
메뉴 링크는 아직 만들어지지 않았습니다. `initScrollSpy` 는 링크가 0개면
조용히 `return` 하도록 짜여 있어서 **에러 없이 아무 일도 안 일어났습니다.**

**해결** — 타이밍에 기대지 않고 의존 관계를 명시했습니다.

```js
// config.js — 메뉴를 다 만든 뒤
window.SITE_CONFIG_APPLIED = true;
document.dispatchEvent(new CustomEvent("site:config-applied"));

// nav.js — 그 신호를 기다림
if (window.SITE_CONFIG_APPLIED) init();                       // 이미 끝났으면 바로
else if (window.SITE_CONFIG)
  document.addEventListener("site:config-applied", init, { once: true });
else if (document.readyState === "loading")                   // config.js 없는 페이지
  document.addEventListener("DOMContentLoaded", init);
else init();
```

플래그와 이벤트를 **둘 다** 두는 이유는, 이벤트가 이미 지나간 뒤에
로드되는 스크립트도 상태를 알 수 있어야 하기 때문입니다.

**교훈** — "실행 순서가 맞겠지"라는 가정은 파일 하나만 `defer` 를 붙였다
떼도 깨집니다. 순서가 중요하면 **신호를 명시적으로 주고받으세요.**
그리고 조용히 `return` 하는 코드는 디버깅을 어렵게 만듭니다. 개발 중에는
`console.warn` 을 하나 넣어 두는 편이 낫습니다.

---

## 7장. 직접 해보기

난이도 ★☆☆ → ★★★ 순입니다. 답을 보기 전에 먼저 시도해 보세요.

| # | 과제 | 난이도 |
| --- | --- | --- |
| 1 | 브랜드 색을 주황색으로 바꾸기 | ★☆☆ |
| 2 | 메뉴에 "요금제" 항목 추가하기 | ★☆☆ |
| 3 | 카드 모서리를 더 둥글게 (전역) | ★☆☆ |
| 4 | 섹션 상하 여백을 1.5배로 | ★★☆ |
| 5 | `.btn--danger` 버튼 만들기 | ★★☆ |
| 6 | 4칸짜리 통계 블록 추가하기 | ★★☆ |
| 7 | 드로어를 오른쪽이 아닌 왼쪽에서 열리게 | ★★☆ |
| 8 | 하위 페이지 `terms.html` 만들고 사이트맵에 넣기 | ★★★ |

<details>
<summary><b>1. 브랜드 색 바꾸기</b></summary>

`assets/js/site.config.js` 에서 한 줄만 고칩니다.

```js
brandColor: "#e0561f",
```

새로고침하면 버튼·링크·강조 텍스트가 전부 주황으로 바뀝니다.
`config.js` 의 `applyBrandColor()` 가 이 색 하나에서 `--brand-50` ~
`--brand-900` 10단계를 계산해 주입하기 때문입니다.

확인: 콘솔에서
`getComputedStyle(document.documentElement).getPropertyValue("--brand-600")`

시안 단계에서는 이렇게 쓰고, **확정되면 `tokens.css` 에 직접 반영**하세요.
런타임 주입은 첫 페인트 직후에 색이 한 번 바뀝니다.
</details>

<details>
<summary><b>2. 메뉴 항목 추가</b></summary>

`site.config.js` 의 `nav` 배열에 추가합니다.

```js
nav: [
  { label: "서비스", href: "#services" },
  { label: "요금제", href: "#pricing" },   // 추가
  ...
],
```

`index.html` 은 건드리지 않습니다. `config.js` 의 `buildNav()` 가 배열을
읽어 `<a>` 를 만들어 넣습니다.

**주의** — `#pricing` 섹션이 실제로 없으면 스크롤스파이 대상에서 자동
제외됩니다 (`document.querySelector` 가 `null` 을 반환하는 항목은
걸러집니다). 클릭해도 이동하지 않는 게 정상입니다.
</details>

<details>
<summary><b>3. 카드 모서리 둥글게</b></summary>

`components.css` 의 `.card` 를 고치는 게 아니라 `tokens.css` 를 고칩니다.

```css
--radius-lg: 24px;   /* 16px → 24px */
```

카드뿐 아니라 `--radius-lg` 를 쓰는 모든 곳이 함께 바뀝니다. 이게
토큰을 쓰는 이유입니다. **한 군데만** 바꾸고 싶다면 그때는
`.card { border-radius: 24px; }` 가 맞습니다.
</details>

<details>
<summary><b>4. 섹션 여백 1.5배</b></summary>

```css
--section-y: clamp(5.25rem, 3.6rem + 7.2vw, 9.75rem);
```

원래 값은 `clamp(3.5rem, 2.4rem + 4.8vw, 6.5rem)` 입니다. `clamp(최소,
선호, 최대)` 의 세 값을 모두 1.5배 했습니다.

`clamp` 는 화면 폭에 따라 값이 매끄럽게 변하게 합니다. 미디어 쿼리로
"768px 이하면 40px" 같은 계단식 분기를 만들 필요가 없어집니다.
`2.4rem + 4.8vw` 에서 `vw` 가 화면 폭 비례분입니다.
</details>

<details>
<summary><b>5. <code>.btn--danger</code> 만들기</b></summary>

`components.css` 의 `.btn--primary` 바로 아래에 추가합니다.

```css
.btn--danger {
  background-color: var(--critical);
  color: #fff;
}

.btn--danger:hover {
  background-color: color-mix(in srgb, var(--critical) 85%, black);
  color: #fff;
}
```

`--critical` 은 `tokens.css` 에 이미 정의되어 있습니다. `:hover` 에도
`color` 를 다시 쓰는 이유는 `base.css` 의 `a:hover { color: ... }` 가
덮어쓰는 걸 막기 위해서입니다 (3장의 캐스케이드).

`color-mix()` 는 색을 섞는 CSS 함수입니다. 어두운 변형을 만들려고 새
변수를 추가할 필요가 없습니다.
</details>

<details>
<summary><b>6. 4칸 통계 블록</b></summary>

`index.html` 의 아무 섹션 안에 넣어 보세요.

```html
<div class="grid grid--4">
  <div class="card">
    <p class="card__body">누적 프로젝트</p>
    <p style="font-size: var(--text-3xl); font-weight: var(--weight-bold)">128</p>
  </div>
  <!-- 3개 더 -->
</div>
```

미디어 쿼리를 하나도 쓰지 않았는데 모바일에서 1열이 됩니다.

```css
.grid {
  grid-template-columns: repeat(auto-fit, minmax(min(var(--grid-min), 100%), 1fr));
}
.grid--4 { --grid-min: 210px; }
```

`auto-fit` + `minmax` 는 "210px 이상 확보되는 만큼만 칸을 만들라"는
뜻입니다. `min(210px, 100%)` 는 화면이 210px 보다 좁을 때 넘치는 걸
막습니다.

실무에서는 인라인 `style` 대신 `.stat__value` 같은 클래스를
`components.css` 에 만드는 게 맞습니다.
</details>

<details>
<summary><b>7. 드로어를 왼쪽에서 열기</b></summary>

`layout.css` 의 `@media (max-width: 860px)` 안에서 세 곳을 바꿉니다.

```css
.nav {
  right: auto;                    /* right: 0 해제 */
  left: 0;
  border-left: none;
  border-right: 1px solid var(--border);
  transform: translateX(-100%);   /* 왼쪽 밖으로 */
}
```

열린 상태(`body.nav-open .nav { transform: translateX(0); }`)는 그대로
둡니다. 방향만 바뀌므로 JS 는 전혀 손댈 필요가 없습니다.

**생각해 볼 점** — `display: none` 이 아니라 `transform` 으로 숨기는
이유는? 애니메이션이 가능하고, `transform` 은 레이아웃 재계산 없이
합성(compositing) 단계에서만 처리돼 훨씬 부드럽기 때문입니다.
대신 화면 밖 요소가 포커스를 받지 않도록 `visibility: hidden` 을 함께
씁니다.
</details>

<details>
<summary><b>8. 하위 페이지 만들기</b></summary>

1. `index.html` 을 `terms.html` 로 복사
2. `<!-- seo:start --> ~ <!-- seo:end -->` 사이를 이 페이지에 맞게 직접 수정
   (자동 생성 대상은 `index.html` 뿐입니다)
3. `<main>` 안을 아래로 교체

```html
<main class="page__main" id="main">
  <section class="section">
    <div class="container container--narrow">
      <h1>이용약관</h1>
      <div class="prose">
        <h2>제1조 (목적)</h2>
        <p>...</p>
      </div>
    </div>
  </section>
</main>
```

4. `./run.sh seo` 실행 → `sitemap.xml` 에 `/terms.html` 이 자동 추가됨

`prose` 클래스는 긴 본문용입니다 (`max-width: 70ch`, 넉넉한 줄간격,
자식 요소 자동 간격). 약관·개인정보처리방침처럼 서식 없는 글에 씁니다.

**확인** — `./run.sh seo` 출력이 "2개 페이지"로 바뀌어야 합니다.
`collectPages()` 가 `assets/`, `tools/` 를 건너뛰고 `.html` 만 모읍니다.
</details>

---

## 8장. 디버깅 도구

크롬 개발자도구(F12)에서 이 프로젝트를 뜯어볼 때 쓰는 것들입니다.

| 도구 | 위치 | 쓰는 상황 |
| --- | --- | --- |
| Styles | Elements 탭 오른쪽 | 어떤 규칙이 이겼는지 (취소선 = 덮어써짐) |
| Computed | Elements 탭 오른쪽 | 최종 계산값. CSS 변수 실제 값 확인 |
| Layers | ⋮ → More tools | 쌓임 순서를 3D 로 (사례 2) |
| Rendering → Paint flashing | ⋮ → More tools | 스크롤 시 다시 그려지는 영역 |
| 반응형 모드 | Ctrl+Shift+M | 모바일 폭 테스트 (861px 경계 확인) |
| Lighthouse | 별도 탭 | SEO·접근성·성능 점수 |

콘솔에서 바로 써 볼 수 있는 스니펫:

```js
// 특정 좌표에서 실제로 클릭되는 요소가 무엇인가 (사례 2의 결정타)
document.elementFromPoint(360, 32)

// CSS 변수의 현재 값
getComputedStyle(document.documentElement).getPropertyValue("--accent")

// 설정값 확인 · 즉석 변경
window.SITE_CONFIG

// 테마를 자동 상태로 되돌리기
localStorage.removeItem("site-theme"); location.reload();

// 주입된 구조화 데이터 확인
JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)
```

배포 전에는 Lighthouse 를 한 번 돌려 보세요. SEO 항목이 이 프로젝트에서
이미 대부분 채워져 있어야 정상입니다 (meta description, canonical,
`lang` 속성, 뷰포트, 링크 이름 등).

---

## 9장. 더 읽을거리

이 프로젝트에서 실제로 쓴 개념들의 원문 문서입니다.

- [쌓임 맥락(Stacking context)](https://developer.mozilla.org/ko/docs/Web/CSS/CSS_positioned_layout/Stacking_context) — 사례 2
- [컨테이닝 블록](https://developer.mozilla.org/ko/docs/Web/CSS/CSS_display/Containing_block) — 사례 1
- [CSS 사용자 지정 속성(변수)](https://developer.mozilla.org/ko/docs/Web/CSS/CSS_cascading_variables/Using_CSS_custom_properties) — 4장
- [`<script>` 의 defer / async](https://developer.mozilla.org/ko/docs/Web/HTML/Reference/Elements/script#defer) — 2장, 사례 3
- [IntersectionObserver](https://developer.mozilla.org/ko/docs/Web/API/Intersection_Observer_API) — 5장
- [`clamp()`](https://developer.mozilla.org/ko/docs/Web/CSS/clamp) — 4번 과제
- [`prefers-color-scheme`](https://developer.mozilla.org/ko/docs/Web/CSS/@media/prefers-color-scheme) — 4장
- [Open Graph 프로토콜](https://ogp.me/) — 7장 SEO
- [schema.org LocalBusiness](https://schema.org/LocalBusiness) — 구조화 데이터

---

## 부록. 용어 정리

| 용어 | 뜻 |
| --- | --- |
| FOUC | 스타일 적용 전 화면이 한 번 번쩍이는 현상 |
| 캐스케이드 | 여러 CSS 규칙 중 무엇이 이길지 정하는 규칙 |
| 명시도 | 선택자가 얼마나 구체적인지 (`#id` > `.class` > `태그`) |
| 쌓임 맥락 | `z-index` 순서를 다투는 독립된 그룹 |
| 컨테이닝 블록 | `position`/`%` 계산의 기준이 되는 상자 |
| 디자인 토큰 | 색·간격 같은 디자인 결정을 이름 붙여 재사용하는 값 |
| 의미 토큰 | "무슨 색인가"가 아니라 "어디에 쓰는가"로 이름 붙인 변수 |
| 구조화 데이터 | 검색엔진이 읽는 기계용 정보 (JSON-LD) |
| 스로틀링 | 자주 발생하는 이벤트의 처리 횟수를 줄이는 기법 |
