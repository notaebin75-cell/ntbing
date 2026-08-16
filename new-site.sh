#!/usr/bin/env bash
#
# new-site.sh — 표준 기본틀(site/)에서 새 고객사 사이트를 만듭니다.
#
# 사용법
#   ./new-site.sh <슬러그> ["상호명"]
#
# 예
#   ./new-site.sh haneul-cafe "하늘카페"
#   → clients/haneul-cafe/ 생성, 상호명까지 채워진 상태로 시작
#
# 슬러그는 폴더 이름이자 나중에 배포 경로에 쓰이는 값이라
# 영문 소문자·숫자·하이픈만 허용합니다.
#
# 규칙: site/ 는 항상 비어 있는 템플릿으로 유지합니다.
#       고객사 내용은 반드시 clients/<슬러그>/ 안에서만 작업하세요.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

TEMPLATE="site"
CLIENTS_DIR="clients"

if [ -t 1 ]; then
  BOLD=$'\033[1m'; DIM=$'\033[2m'; RED=$'\033[31m'
  GREEN=$'\033[32m'; YELLOW=$'\033[33m'; RESET=$'\033[0m'
else
  BOLD=""; DIM=""; RED=""; GREEN=""; YELLOW=""; RESET=""
fi

ok()   { printf '%s✓%s %s\n' "$GREEN" "$RESET" "$*"; }
warn() { printf '%s!%s %s\n' "$YELLOW" "$RESET" "$*"; }
fail() { printf '%s✗%s %s\n' "$RED" "$RESET" "$*"; }

usage() {
  sed -n '3,17p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

# BSD sed(맥)와 GNU sed(리눅스)의 -i 옵션이 서로 달라서, 임시 파일을 거칩니다.
subst() {
  local file="$1" from="$2" to="$3"
  sed "s|${from}|${to}|g" "$file" > "$file.tmp" && mv "$file.tmp" "$file"
}

# ---------------------------------------------------------------------------
# 입력 확인
# ---------------------------------------------------------------------------
SLUG="${1:-}"
NAME="${2:-}"

if [ -z "$SLUG" ] || [ "$SLUG" = "help" ] || [ "$SLUG" = "-h" ] || [ "$SLUG" = "--help" ]; then
  usage
  exit 0
fi

if ! printf '%s' "$SLUG" | grep -qE '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$'; then
  fail "슬러그는 영문 소문자·숫자·하이픈만 쓸 수 있습니다: $SLUG"
  echo "  예: haneul-cafe, seoul-dental, studio-2026"
  exit 1
fi

# 상호명에 sed 구분자나 따옴표가 들어가면 치환이 깨집니다.
if printf '%s' "$NAME" | grep -q '[|"\\]'; then
  fail '상호명에 | " \ 문자는 쓸 수 없습니다. 생성 후 직접 입력하세요.'
  exit 1
fi

TARGET="$CLIENTS_DIR/$SLUG"

if [ -e "$TARGET" ]; then
  fail "이미 있습니다: $TARGET"
  echo "  다른 슬러그를 쓰거나, 기존 폴더를 옮긴 뒤 다시 실행하세요."
  exit 1
fi

if [ ! -d "$TEMPLATE" ]; then
  fail "기본틀 폴더가 없습니다: $TEMPLATE/"
  exit 1
fi

# ---------------------------------------------------------------------------
# 복제
# ---------------------------------------------------------------------------
mkdir -p "$CLIENTS_DIR"
cp -R "$TEMPLATE" "$TARGET"

# 템플릿에서 만들어진 산출물은 새 사이트 값으로 다시 만들 것이므로 지웁니다.
rm -rf "$TARGET/node_modules"
rm -f "$TARGET/sitemap.xml" "$TARGET/robots.txt"

ok "기본틀 복제: $TEMPLATE/ → $TARGET/"

CONFIG="$TARGET/assets/js/site.config.js"

# 공개 전까지는 검색엔진 색인을 막아 둡니다. 오픈 시점에 false 로 바꾸세요.
subst "$CONFIG" 'noindex: false' 'noindex: true'
ok "seo.noindex = true (공개 전 색인 차단)"

if [ -n "$NAME" ]; then
  subst "$CONFIG" 'siteName: "브랜드명"' "siteName: \"$NAME\""
  subst "$TARGET/site.webmanifest" '"브랜드명"' "\"$NAME\""
  ok "상호명 입력: $NAME"
else
  warn "상호명 미입력 — site.config.js 의 siteName 을 직접 채우세요."
fi

# ---------------------------------------------------------------------------
# SEO 산출물 생성
# ---------------------------------------------------------------------------
if command -v node >/dev/null 2>&1; then
  (cd "$TARGET" && node tools/build-seo.mjs >/dev/null 2>&1) || true
  ok "메타 태그 · robots.txt 생성"
else
  warn "node 가 없어 SEO 산출물은 건너뜁니다. 나중에 ./run.sh seo 를 실행하세요."
fi

# ---------------------------------------------------------------------------
# 안내
# ---------------------------------------------------------------------------
cat <<EOF

${BOLD}다음 단계${RESET}

  1. cd $TARGET
  2. assets/js/site.config.js  ${DIM}상호·슬로건·설명·도메인·연락처·사업자정보 입력${RESET}
  3. assets/css/tokens.css     ${DIM}고객사 CI 색상·폰트 반영${RESET}
  4. assets/img/               ${DIM}파비콘·OG 이미지 교체 (OG는 1200×630)${RESET}
  5. ./run.sh                  ${DIM}http://localhost:4173 에서 확인${RESET}
  6. ./run.sh check            ${DIM}배포 전 점검 (공개 시 noindex 를 false 로)${RESET}

  ${DIM}학습 자료: docs/START-HERE.md → $TARGET/docs/LEARN.md${RESET}

EOF
