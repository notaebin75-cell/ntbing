#!/usr/bin/env bash
#
# run.sh — 사이트 로컬 실행 / SEO 재생성 / 상태 점검
#
# 사용법
#   ./run.sh            로컬 서버 실행 (기본 포트 4173)
#   ./run.sh serve 8080 포트 지정해서 실행
#   ./run.sh seo        메타 태그 · robots.txt · sitemap.xml 재생성
#   ./run.sh check      배포 전 설정값 점검
#   ./run.sh preview    공유용 단일 HTML 파일 생성 (preview.html)
#   ./run.sh help       도움말
#
# 이 스크립트 자체도 학습 자료입니다. docs/LEARN.md 1장과 함께 읽어 보세요.

# -e: 명령이 실패하면 즉시 중단
# -u: 정의되지 않은 변수를 쓰면 에러 (오타로 인한 조용한 버그 방지)
# -o pipefail: 파이프 중간 명령이 실패해도 잡아냄
set -euo pipefail

# 스크립트가 어디서 실행되든 site/ 를 기준으로 동작하게 고정합니다.
# BASH_SOURCE[0] = 이 스크립트의 경로
SITE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SITE_DIR"

CONFIG="assets/js/site.config.js"

# 터미널이 색을 지원할 때만 ANSI 코드를 씁니다 (로그 파일로 리다이렉트 시 깨짐 방지)
if [ -t 1 ]; then
  BOLD=$'\033[1m'; DIM=$'\033[2m'; RED=$'\033[31m'
  GREEN=$'\033[32m'; YELLOW=$'\033[33m'; RESET=$'\033[0m'
else
  BOLD=""; DIM=""; RED=""; GREEN=""; YELLOW=""; RESET=""
fi

info() { printf '%s\n' "$*"; }
ok()   { printf '%s✓%s %s\n' "$GREEN" "$RESET" "$*"; }
warn() { printf '%s!%s %s\n' "$YELLOW" "$RESET" "$*"; }
fail() { printf '%s✗%s %s\n' "$RED" "$RESET" "$*"; }

# ---------------------------------------------------------------------------
# serve — 정적 서버 실행
#
# 왜 파일을 더블클릭하면 안 되나?
#   index.html 이 /assets/... 처럼 루트 기준 절대경로를 쓰기 때문입니다.
#   file:// 로 열면 루트가 디스크 최상단이 되어 CSS·JS 를 못 찾습니다.
#   또 file:// 에서는 fetch·모듈 로딩이 보안 정책에 막힙니다.
# ---------------------------------------------------------------------------
serve() {
  local port="${1:-${PORT:-4173}}"

  if command -v python3 >/dev/null 2>&1; then
    info "${BOLD}http://localhost:${port}${RESET} 에서 실행 중  ${DIM}(Ctrl+C 로 종료)${RESET}"
    info ""
    python3 -m http.server "$port" --directory "$SITE_DIR"
  elif command -v npx >/dev/null 2>&1; then
    warn "python3 이 없어 npx serve 로 대체합니다."
    npx --yes serve --listen "$port" "$SITE_DIR"
  else
    fail "python3 도 npx 도 없습니다. 둘 중 하나를 설치해 주세요."
    exit 1
  fi
}

# ---------------------------------------------------------------------------
# seo — site.config.js 값으로 산출물 재생성
# ---------------------------------------------------------------------------
seo() {
  if ! command -v node >/dev/null 2>&1; then
    fail "node 가 필요합니다 (https://nodejs.org)."
    exit 1
  fi
  node tools/build-seo.mjs
}

# ---------------------------------------------------------------------------
# check — 배포 전 점검
#
# 실수하기 쉬운 항목만 골라 확인합니다. 통과하지 못하면 종료 코드 1 을
# 반환하므로 나중에 CI 에 그대로 연결할 수 있습니다.
# ---------------------------------------------------------------------------
check() {
  local problems=0

  info "${BOLD}설정 점검${RESET}"

  # 1. 배포 도메인이 아직 예시값인가
  #    설정 키를 정확히 집어야 합니다. 그냥 'example.com' 을 찾으면 주석과
  #    자리표시 이메일(hello@example.com)까지 걸려 항상 경고가 뜹니다.
  if grep -qE 'url:[[:space:]]*"[^"]*example\.com' "$CONFIG"; then
    warn "배포 도메인(url)이 아직 example.com 입니다."
    problems=$((problems + 1))
  else
    ok "배포 도메인 설정됨"
  fi

  # 2. 색인 차단 상태인가 (공개 직전에 반드시 확인)
  if grep -qE 'noindex:\s*true' "$CONFIG"; then
    warn "seo.noindex 가 true 입니다 — 검색엔진이 이 사이트를 색인하지 않습니다."
    problems=$((problems + 1))
  else
    ok "색인 허용 상태"
  fi

  # 3. 자리표시 값이 그대로 남아 있는가 (값만 검사, 주석은 제외)
  if grep -qE 'siteName:[[:space:]]*"브랜드명"' "$CONFIG"; then
    warn "상호(siteName)가 아직 자리표시값입니다."
    problems=$((problems + 1))
  else
    ok "상호 입력됨"
  fi

  if grep -qE 'email:[[:space:]]*"hello@example\.com"' "$CONFIG"; then
    warn "대표 이메일이 아직 자리표시값입니다."
    problems=$((problems + 1))
  else
    ok "대표 이메일 입력됨"
  fi

  # 4. 필수 이미지가 있는가
  for img in favicon.svg og-image.png apple-touch-icon.png; do
    if [ -f "assets/img/$img" ]; then
      ok "assets/img/$img 존재"
    else
      fail "assets/img/$img 없음"
      problems=$((problems + 1))
    fi
  done

  # 5. SEO 산출물이 최신인가
  # site.config.js 가 sitemap.xml 보다 나중에 수정됐다면 재생성이 필요합니다.
  if [ -f sitemap.xml ] && [ "$CONFIG" -nt sitemap.xml ]; then
    warn "설정이 sitemap.xml 보다 최신입니다 — ./run.sh seo 를 실행하세요."
    problems=$((problems + 1))
  fi

  info ""
  if [ "$problems" -eq 0 ]; then
    ok "${BOLD}점검 통과 — 배포 준비 완료${RESET}"
  else
    warn "${BOLD}확인이 필요한 항목 ${problems}건${RESET}  ${DIM}(개발 중이라면 정상입니다)${RESET}"
    return 1
  fi
}

# ---------------------------------------------------------------------------
# preview — CSS·JS 를 본문에 끼워 넣은 단일 HTML 파일 생성
#
# 파일 하나만 전달해야 하거나 외부 요청이 막힌 곳에 올릴 때 씁니다.
# 실제 배포는 원본 구조 그대로 올리세요 (캐시·유지보수 때문).
# ---------------------------------------------------------------------------
preview() {
  if ! command -v node >/dev/null 2>&1; then
    fail "node 가 필요합니다 (https://nodejs.org)."
    exit 1
  fi
  node tools/build-preview.mjs "$@"
}

usage() {
  # 파일 상단 주석 블록을 그대로 도움말로 재사용합니다.
  sed -n '3,13p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
}

# ---------------------------------------------------------------------------
# 진입점 — 첫 번째 인자로 하위 명령을 고릅니다.
# ---------------------------------------------------------------------------
case "${1:-serve}" in
  serve) serve "${2:-}" ;;
  seo)   seo ;;
  check) check ;;
  preview) shift; preview "$@" ;;
  help|-h|--help) usage ;;
  *)
    fail "알 수 없는 명령: $1"
    info ""
    usage
    exit 1
    ;;
esac
