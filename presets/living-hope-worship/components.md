# Living Hope Worship — 컴포넌트 스펙

`tokens.css`를 전제로 한 구성 요소 명세입니다. 화면에서 확인된 것만 적었고,
확인되지 않은 부분(호버 상태, 스크롤 동작 등)은 **[추정]**으로 표시했습니다.

---

## 01. 헤더 (고정)

```
┌────────────────────────────────────────────────────────────┐
│  (≡)              LIVING                            (↗)    │
│                   H—OPE                                    │
│                   WORSHIP                                  │
└──────────────────────────────────────────── hairline ──────┘
```

| 항목 | 값 |
|---|---|
| position | `fixed`, `z-index: var(--lhw-z-header)` |
| 높이 | `var(--lhw-header-h)` (72–108px) |
| 배경 | 투명. 히어로 사진 위에 그대로 얹힘 |
| 하단 | `border-bottom: 1px solid var(--lhw-rule-on-ink)` |
| 배치 | 3영역 그리드 `auto 1fr auto`, 워드마크는 가운데 정렬 |
| 좌우 여백 | `var(--lhw-gutter)` |

- 헤더는 스크롤해도 사라지지 않고, 밝은 섹션에 진입하면 글자·테두리가 잉크색으로 반전됩니다. **[추정 — 스크린샷은 어두운 구간만 포착]**

### 워드마크

3줄 스택, 가운데 정렬. `LIVING` / `H—OPE` / `WORSHIP`.

- 서체: `--lhw-font-label`, 크기 `--lhw-fs-label`, 자간 `--lhw-tr-wordmark` (0.34em)
- 가운데 줄의 `H`와 `O` 사이를 가로선이 관통합니다. 이 선이 로고타입의 유일한 조형 장치이므로 **자간을 줄이면 로고가 무너집니다.**
- 구현: `H`, `OPE`를 각각 `<span>`으로 두고 그 사이에 `width: 0.9em; height: 1px` 인라인 규칙선 삽입

### 원형 버튼 (좌: 메뉴 / 우: 바로가기)

| 상태 | 스타일 |
|---|---|
| 기본 | `border: 1px solid currentColor`, 배경 투명, 지름 `--lhw-circle-btn` |
| 활성 (메뉴 열림) | 배경 `#fff` 채움, 아이콘 `--lhw-ink-900`으로 반전 |
| 호버 | 배경 `currentColor` 채움 + 아이콘 반전, `--lhw-dur-fast` **[추정]** |

- 곡률이 허용되는 유일한 요소입니다. 나머지 모든 면·카드·이미지는 직각.

---

## 02. 히어로

```
[전면 흑백 사진 + 세로 3-스톱 베일]

  YOUTH WORSHIP COLLECTIVE · SEOUL          ← 이브로우 라벨

  LIVING HOPE                               ← 솔리드 세리프
     WORSHIP                                ← 아웃라인 세리프 (겹침)

  AS ECCLESIA, WE WORSHIP TOGETHER.
  다음 세대가 산 소망으로                    ─────────────────
  함께 예배하는 공동체                        NEXT GATHERING
                                             同行 : KNOWN      ↘
```

| 항목 | 값 |
|---|---|
| 높이 | `100svh` (모바일 주소창 대응) |
| 이미지 | `object-fit: cover`, `filter: var(--lhw-photo-filter)` |
| 오버레이 | `--lhw-veil` (상단 0.72 → 중단 0.34 → 하단 0.88) |
| 하단 영역 | 좌: 태그라인 블록 / 우: 다음 모임 카드, `justify-content: space-between` |

### 아웃라인 텍스트 (시그니처)

```css
.lhw-hero__line--stroke {
  color: transparent;
  -webkit-text-stroke: var(--lhw-stroke-w) var(--lhw-stroke-color);
  margin-top: -0.22em;   /* 앞줄과 겹쳐 물리게 */
  margin-left: 0.35em;   /* 살짝 밀어 계단식으로 */
}
```

- 두 줄은 반드시 **세로로 겹쳐야** 합니다. 겹침이 없으면 평범한 2행 제목이 되어 버립니다.
- `-webkit-text-stroke` 미지원 브라우저 대비: `@supports not (-webkit-text-stroke: 1px)` 안에서 `color: rgba(250,250,247,0.35)` 폴백.
- 획 두께는 화면이 커져도 1px 고정. 글자가 커질수록 획이 상대적으로 가늘어지며 우아해집니다.

### 이브로우 라벨

`YOUTH WORSHIP COLLECTIVE · SEOUL` — 라벨 토큰 그대로. 구분자는 가운뎃점(`·`), 앞뒤 공백 포함.

### 다음 모임 카드

- 상단 `1px` 규칙선 (전체 폭)
- `NEXT GATHERING` 라벨 → 제목 `同行 : KNOWN`
- 제목은 **한자 + 세리프 라틴** 조합. 한자는 한글 서체, 콜론 뒤 로마자는 `--lhw-font-display`
- 우하단 `↘` 대각 화살표

---

## 03. 메뉴 오버레이

```
 01   VISION
 ─────────────────────────────────
 02   WORSHIP
 ─────────────────────────────────
 03   ARCHIVE
 ─────────────────────────────────
 04   SUPPORT
 ─────────────────────────────────
 05   JOIN
 ─────────────────────────────────
```

| 항목 | 값 |
|---|---|
| 배경 | `rgba(5,5,5,0.94)` — 히어로가 아주 희미하게 비침 |
| 백드롭 | `backdrop-filter: blur(2px)` **[추정]** |
| 항목 서체 | `--lhw-font-display`, `--lhw-fs-menu`, weight 400 |
| 번호 | `--lhw-fs-index`, 세리프, 올드스타일 숫자, `--lhw-fg-muted` |
| 구분선 | 각 항목 아래 전체 폭 `1px solid var(--lhw-rule-on-ink)` |
| 번호↔라벨 간격 | 약 `4rem` (번호는 좌측 고정 열) |

동작:
- 열림 시 항목이 아래에서 위로 순차 등장, 간격 `--lhw-stagger` (70ms), 지속 `--lhw-dur-mid`
- 호버 시 라벨이 우측으로 소폭 이동(`translateX(0.15em)`) **[추정]**
- 열린 동안 `body { overflow: hidden }`, 좌측 버튼은 흰 원으로 반전
- 접근성: `role="dialog" aria-modal="true"`, ESC 닫기, 포커스 트랩, 닫을 때 햄버거로 포커스 복귀

---

## 04. 마퀴 티커

```
··· LIVING HOPE · AS ECCLESIA, WE WORSHIP TOGETHER · 산 소망으로 함께 예배합니다 · ···
```

| 항목 | 값 |
|---|---|
| 위치 | 어두운 히어로 → 밝은 섹션 사이 전환 지점 |
| 테두리 | 상하 `1px` 규칙선 |
| 높이 | 약 `3.5rem` |
| 서체 | `--lhw-font-display`, **이탤릭**, `--lhw-tr-ticker` (0.18em) |
| 애니메이션 | `translateX(0 → -50%)`, `var(--lhw-marquee-dur)` linear infinite |

- 트랙을 **정확히 2벌** 복제하고 `-50%`까지 이동시켜야 이음매가 보이지 않습니다.
- 문구는 영문과 한글을 번갈아 배치: `LIVING HOPE` → `AS ECCLESIA, WE WORSHIP TOGETHER` → `산 소망으로 함께 예배합니다` 반복.
- 한글 구간도 동일한 넓은 자간을 유지합니다.
- `prefers-reduced-motion`에서 정지 (토큰 파일에 처리됨).

---

## 05. 섹션 라벨

```
─────────────────────
LIVING HOPE WORSHIP STORY
```

- 텍스트 바로 **위에 붙은** 짧은 규칙선. 텍스트 폭만큼만 그어짐
- 구현: `display: inline-block; border-top: 1px solid var(--lhw-rule-strong-bone); padding-top: 0.5rem`
- 밝은 면에서는 선이 거의 검정(`--lhw-rule-strong-bone`)으로 진합니다. 다른 헤어라인보다 강함
- 모든 섹션이 이 라벨로 시작합니다: `LIVING HOPE WORSHIP STORY`, `NEXT WORSHIP`, `NEXT GATHERING` …

---

## 06. 비대칭 2단 섹션

```
┌─ 7/12 ──────────────────────┐  ┌─ 5/12 ─────────────┐
│ ─────                       │  │ ───────────────────│
│ LIVING HOPE WORSHIP STORY   │  │ 1 PETER 1:3        │
│                             │  │                    │
│ 다음 세대가 다시            │  │ 찬양과 말씀, 기도  │
│ 예배하기를 꿈꿉니다.        │  │ 안에서 …           │
│                             │  │ ───────────────────│
│                             │  │ 팀 소개 더 보기  + │
└─────────────────────────────┘  └────────────────────┘
```

- 좌: 라벨 + 한글 대형 헤드라인 (`--lhw-fs-kr-display`, weight 700)
- 우: 성구 참조 + 해설 본문 + 아코디언. 폭이 좁아 본문이 3–4줄로 접힘
- 두 열의 **상단 정렬을 맞추지 않습니다.** 우측 열이 좌측보다 약간 아래에서 시작
- 다음 섹션(`NEXT WORSHIP`)은 좌우를 뒤집어 라벨을 좌측에, 헤드라인을 **우측 정렬**로 배치 → 지그재그 리듬
- 섹션 간 수직 여백 `--lhw-section-y`. 화면의 절반 가까이가 빈 공간

### 성구 참조

- `1 PETER 1:3` — `--lhw-font-display`, **이탤릭**, `font-variant-numeric: oldstyle-nums`
- 색 `--lhw-on-bone-muted`, 자간 소폭 확대(0.06em)
- 해설 본문은 한글 산세리프 400, `--lhw-on-bone-muted`, 행간 1.75

### 아코디언 행

| 항목 | 값 |
|---|---|
| 구조 | 라벨 좌측 / `+` 우측, 행 전체가 클릭 영역 |
| 테두리 | 상하 `1px solid var(--lhw-rule-on-bone)` |
| 높이 | 약 `3.5rem` |
| 열림 표시 | `+` → 45° 회전하여 `×`, `--lhw-dur-fast` **[추정]** |
| 마크업 | `<details>` / `<summary>` 권장 (JS 없이 접근성 확보) |

---

## 07. 한글 대형 헤드라인 규칙

- 항상 **2줄**, 마침표로 끝맺음: `다음 세대가 다시 / 예배하기를 꿈꿉니다.`
- 줄바꿈은 자동에 맡기지 말고 `<br>` 또는 `text-wrap: balance`로 고정
- 자간 `-0.02em` — 한글 굵은 산세리프는 기본 자간이 넓어 보여서 살짝 조여야 라틴 디스플레이와 밀도가 맞습니다
- 행간 1.2. 라틴 히어로(0.84)처럼 붙이면 받침이 부딪힙니다

---

## 08. 반응형 기준점

| 폭 | 처리 |
|---|---|
| ≥ 1280px | 12단 그리드, 비대칭 2단 유지, 히어로 2행 겹침 |
| 768–1279px | 2단 → 7/5에서 8/4로. 메뉴 항목 크기 한 단계 축소 |
| < 768px | 단일 열. 히어로 겹침은 유지하되 `margin-left` 제거, 다음 모임 카드는 태그라인 아래로 내림. 티커 자간 0.12em으로 축소 |

---

## 09. 접근성 점검 항목

- 사진 위 흰 텍스트: 베일 하단 스톱이 0.88이라 대비는 확보되나, **베일을 옅게 조정하면 반드시 재측정**
- 아웃라인 텍스트는 획이 1px이라 본문 용도로 절대 사용 금지. 장식적 대형 표제 전용
- `--lhw-on-bone-muted`(#6e6c64) / `--lhw-bone-100`(#efeee8) 대비 약 4.9:1 — 본문 통과, 작은 글자에는 여유 없음
- 라벨 자간 0.28em은 스크린 리더에 영향 없으나, `text-transform: uppercase`를 쓰고 원문은 소문자로 두어야 읽기가 자연스럽습니다
- 메뉴 오버레이: 포커스 트랩 + ESC + 배경 스크롤 잠금 필수
