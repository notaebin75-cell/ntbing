/* ==========================================================================
   build-seo.mjs — site.config.js 값으로 SEO 산출물 생성
   --------------------------------------------------------------------------
   실행:  node tools/build-seo.mjs        (site/ 디렉터리 기준, 의존성 없음)

   생성/갱신 대상
     1. index.html 의 <!-- seo:start --> ~ <!-- seo:end --> 블록
        (크롤러가 JS 실행 없이 읽는 정적 메타 태그)
     2. robots.txt
     3. sitemap.xml  — site/ 안의 .html 파일을 자동 수집

   하위 페이지(terms.html 등)의 메타 태그는 페이지마다 내용이 다르므로
   덮어쓰지 않습니다. 해당 페이지는 직접 작성하세요.
   ========================================================================== */

import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* ---------- site.config.js 읽기 ------------------------------------- */

async function loadConfig() {
  const source = await readFile(
    path.join(siteRoot, "assets/js/site.config.js"),
    "utf8"
  );
  // 브라우저용 전역 스크립트를 그대로 재사용하기 위해 window 를 흉내 냅니다.
  const scope = {};
  new Function("window", source)(scope);

  if (!scope.SITE_CONFIG) {
    throw new Error("site.config.js 에서 SITE_CONFIG 를 찾지 못했습니다.");
  }
  return scope.SITE_CONFIG;
}

/* ---------- 유틸 ----------------------------------------------------- */

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const filled = (value) => typeof value === "string" && value.trim() !== "";

const baseUrl = (config) => (config.url || "").replace(/\/+$/, "");

const absolute = (config, value) =>
  !filled(value)
    ? ""
    : /^https?:\/\//i.test(value)
      ? value
      : baseUrl(config) + (value.startsWith("/") ? "" : "/") + value;

/* ---------- 1. index.html 메타 블록 ---------------------------------- */

function renderMetaBlock(config) {
  const title = `${config.siteName} — ${config.tagline}`;
  const description = config.description;
  const canonical = baseUrl(config) + "/";
  const ogImage = absolute(config, config.seo?.ogImage);
  const robots = config.seo?.noindex ? "noindex, nofollow" : "index, follow";

  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta name="author" content="${escapeHtml(config.legalName || config.siteName)}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(config.siteName)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:locale" content="${escapeHtml(config.locale || "ko_KR")}" />`,
  ];

  if (filled(ogImage)) {
    tags.push(
      `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`
    );
  }

  tags.push(
    `<meta name="twitter:card" content="${escapeHtml(config.seo?.twitterCard || "summary_large_image")}" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );

  if (filled(ogImage)) {
    tags.push(`<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`);
  }
  if (filled(config.seo?.twitterSite)) {
    tags.push(
      `<meta name="twitter:site" content="${escapeHtml(config.seo.twitterSite)}" />`
    );
  }
  if (filled(config.seo?.keywords)) {
    tags.push(
      `<meta name="keywords" content="${escapeHtml(config.seo.keywords)}" />`
    );
  }
  if (filled(config.seo?.googleSiteVerification)) {
    tags.push(
      `<meta name="google-site-verification" content="${escapeHtml(config.seo.googleSiteVerification)}" />`
    );
  }
  if (filled(config.seo?.naverSiteVerification)) {
    tags.push(
      `<meta name="naver-site-verification" content="${escapeHtml(config.seo.naverSiteVerification)}" />`
    );
  }

  const indent = " ".repeat(4);
  return tags.map((tag) => indent + tag).join("\n");
}

async function updateIndexMeta(config) {
  const file = path.join(siteRoot, "index.html");
  const html = await readFile(file, "utf8");
  const pattern = /(<!-- seo:start -->)([\s\S]*?)(<!-- seo:end -->)/;

  if (!pattern.test(html)) {
    console.warn("! index.html 에 seo:start/seo:end 마커가 없어 건너뜁니다.");
    return;
  }

  const updated = html.replace(
    pattern,
    (_match, start, _body, end) =>
      `${start}\n${renderMetaBlock(config)}\n    ${end}`
  );

  await writeFile(file, updated, "utf8");
  console.log("✓ index.html 메타 블록 갱신");
}

/* ---------- 2. robots.txt -------------------------------------------- */

async function writeRobots(config) {
  const lines = ["User-agent: *"];

  if (config.seo?.noindex) {
    lines.push("Disallow: /");
    lines.push("", "# seo.noindex=true — 공개 전까지 색인을 차단합니다.");
  } else {
    lines.push("Allow: /");
    lines.push("", `Sitemap: ${baseUrl(config)}/sitemap.xml`);
  }

  await writeFile(path.join(siteRoot, "robots.txt"), lines.join("\n") + "\n", "utf8");
  console.log("✓ robots.txt 생성");
}

/* ---------- 3. sitemap.xml ------------------------------------------- */

async function collectPages(dir = siteRoot, prefix = "") {
  const skip = new Set(["assets", "tools", "node_modules", ".git"]);
  const entries = await readdir(dir, { withFileTypes: true });
  const pages = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || skip.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      pages.push(...(await collectPages(full, `${prefix}${entry.name}/`)));
    } else if (entry.name.endsWith(".html")) {
      const route =
        entry.name === "index.html" ? `${prefix}` : `${prefix}${entry.name}`;
      const { mtime } = await stat(full);
      pages.push({ route: "/" + route, lastmod: mtime.toISOString().slice(0, 10) });
    }
  }

  return pages;
}

async function writeSitemap(config) {
  if (config.seo?.noindex) {
    console.log("- seo.noindex=true 이므로 sitemap.xml 은 생성하지 않습니다.");
    return;
  }

  const pages = (await collectPages()).sort((a, b) =>
    a.route.localeCompare(b.route)
  );

  const body = pages
    .map(({ route, lastmod }) => {
      // 루트는 우선순위를 높게, 나머지는 기본값
      const priority = route === "/" ? "1.0" : "0.7";
      return [
        "  <url>",
        `    <loc>${escapeHtml(baseUrl(config) + route)}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <priority>${priority}</priority>`,
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    body +
    "\n</urlset>\n";

  await writeFile(path.join(siteRoot, "sitemap.xml"), xml, "utf8");
  console.log(`✓ sitemap.xml 생성 (${pages.length}개 페이지)`);
}

/* ---------- 실행 ------------------------------------------------------ */

const config = await loadConfig();

if (!filled(config.url) || config.url.includes("example.com")) {
  console.warn(
    "! site.config.js 의 url 이 아직 example.com 입니다. 배포 도메인으로 교체하세요."
  );
}

await updateIndexMeta(config);
await writeRobots(config);
await writeSitemap(config);
