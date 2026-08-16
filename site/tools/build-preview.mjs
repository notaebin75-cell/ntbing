/* ==========================================================================
   build-preview.mjs — 사이트를 단일 HTML 파일로 합칩니다.
   --------------------------------------------------------------------------
   실행:  node tools/build-preview.mjs [출력경로] [--title "페이지 이름"]
          (기본 출력: preview.html)

   --title 은 브라우저 탭·공유 목록에 뜨는 이름만 바꿉니다. 자리표시 상호가
   그대로인 템플릿을 공유할 때 "브랜드명 — 한 줄 슬로건…" 대신 알아볼 수
   있는 이름을 붙이는 용도입니다.

   왜 필요한가
     index.html 은 CSS·JS 를 /assets/... 경로로 따로 불러옵니다. 파일 하나만
     전달하거나 외부 요청이 막힌 곳(발행 페이지, 이메일 첨부, 사내 뷰어)에
     올리면 스타일이 전부 깨집니다. 이 스크립트는 그 파일들을 본문에 그대로
     끼워 넣어 어디서든 열리는 한 장짜리 파일을 만듭니다.

   출력 형태
     <html>/<head>/<body> 태그 없이 페이지 내용만 내보냅니다. 발행 도구가
     자체 골격으로 감싸기 때문입니다. <body class="page"> 였던 부분은
     <div class="page"> 로 바꿔 같은 레이아웃을 유지합니다.

   주의
     결과물은 보여주기 전용입니다. 실제 배포는 원본 구조 그대로 올리세요.
     (파일이 나뉘어 있어야 브라우저 캐시가 듣고 유지보수도 됩니다)
   ========================================================================== */

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const argv = process.argv.slice(2);
const titleIndex = argv.indexOf("--title");
const titleOverride = titleIndex >= 0 ? argv[titleIndex + 1] : null;
// --title 과 그 값을 뺀 나머지 첫 인자가 출력 경로입니다.
const positional = argv.filter(
  (_, i) => i !== titleIndex && i !== titleIndex + 1
);
const outPath = path.resolve(siteRoot, positional[0] || "preview.html");

const read = (rel) => readFile(path.join(siteRoot, rel), "utf8");

/* ---------- 원본 읽기 ------------------------------------------------ */

const html = await read("index.html");

function must(pattern, label) {
  const match = html.match(pattern);
  if (!match) {
    throw new Error(
      `index.html 에서 ${label} 을(를) 찾지 못했습니다. 구조가 바뀌었다면 이 스크립트도 함께 고쳐야 합니다.`
    );
  }
  return match;
}

const title =
  titleOverride || must(/<title>([\s\S]*?)<\/title>/i, "<title>")[1].trim();
const bodyInner = must(/<body[^>]*>([\s\S]*)<\/body>/i, "<body>")[1];

// 테마 깜빡임 방지 인라인 스크립트 — <head> 의 첫 <script> 블록
const fouc = must(
  /<script>\s*\(function \(\) \{[\s\S]*?<\/script>/i,
  "테마 초기화 인라인 스크립트"
)[0];

/* ---------- 불러오는 파일 목록을 원본 순서대로 수집 ------------------- */

// href="/assets/css/tokens.css" → assets/css/tokens.css
const cssFiles = [...html.matchAll(/<link[^>]+href="\/(assets\/css\/[^"]+)"/g)].map(
  (m) => m[1]
);

// defer 여부까지 함께 기억합니다 (아래에서 배치 위치가 달라집니다)
const jsFiles = [...html.matchAll(/<script([^>]*)\ssrc="\/(assets\/js\/[^"]+)"([^>]*)><\/script>/g)]
  .map((m) => ({
    file: m[2],
    deferred: /\bdefer\b/.test(m[1] + m[3]),
  }));

if (!cssFiles.length || !jsFiles.length) {
  throw new Error("CSS 또는 JS 링크를 찾지 못했습니다.");
}

/* ---------- 합치기 --------------------------------------------------- */

const css = [];
for (const file of cssFiles) {
  css.push(`/* ===== ${file} ===== */\n${await read(file)}`);
}

async function scriptTag(file) {
  const source = await read(file);
  // 인라인 스크립트 안에서 </script> 문자열이 나오면 조기 종료되므로 끊어 줍니다.
  return `<script>\n/* ===== ${file} ===== */\n${source.replace(/<\/script>/gi, "<\\/script>")}\n</script>`;
}

const headScripts = [];
const tailScripts = [];
for (const { file, deferred } of jsFiles) {
  // defer 스크립트는 "문서를 다 읽은 뒤" 실행되는 것이 원래 동작이므로
  // 본문 뒤에 놓아 순서를 맞춥니다.
  (deferred ? tailScripts : headScripts).push(await scriptTag(file));
}

// <body class="page"> 의 역할을 대신할 래퍼
const page = `<div class="page">\n${bodyInner.trim()}\n</div>`;

const output = [
  `<title>${title}</title>`,
  "",
  "<style>",
  css.join("\n\n"),
  "</style>",
  "",
  fouc,
  "",
  page,
  "",
  ...headScripts,
  ...tailScripts,
  "",
].join("\n");

await writeFile(outPath, output, "utf8");

const kb = (Buffer.byteLength(output, "utf8") / 1024).toFixed(0);
console.log(`✓ ${path.relative(siteRoot, outPath)} 생성 (${kb}KB)`);
console.log(`  CSS ${cssFiles.length}개 · JS ${jsFiles.length}개 인라인`);
