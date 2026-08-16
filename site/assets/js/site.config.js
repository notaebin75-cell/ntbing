/* ==========================================================================
   site.config.js — 사이트 전역 설정 (고객사별로 이 파일만 수정)
   --------------------------------------------------------------------------
   빌드 도구 없이 동작하도록 전역 객체로 노출합니다. HTML 에서 다른 스크립트
   보다 먼저 로드되어야 하며, config.js 가 이 값을 읽어 <title>/메타 태그/
   브랜드명/연락처/구조화 데이터를 실제 DOM 에 반영합니다.

   빈 문자열("")로 둔 항목은 적용되지 않고 조용히 건너뜁니다.
   ========================================================================== */

window.SITE_CONFIG = {
  /* ---------- 기본 정보 ---------------------------------------------- */
  siteName: "브랜드명",
  legalName: "주식회사 브랜드",
  tagline: "한 줄 슬로건이 들어갈 자리입니다",
  // 검색결과에 노출되는 설명. 70~150자 권장.
  description:
    "고객사 소개 문구를 여기에 작성합니다. 검색 결과와 SNS 공유 카드에 그대로 노출되므로 핵심 서비스와 지역, 강점을 담아 주세요.",

  // 배포 도메인 (끝에 / 없이). canonical·OG·sitemap 생성에 사용됩니다.
  url: "https://example.com",
  lang: "ko",
  locale: "ko_KR",

  /* ---------- 브랜드 ------------------------------------------------- */
  // 값을 채우면 tokens.css 의 --brand-* 스케일을 런타임에 덮어씁니다.
  // 비워 두면 tokens.css 기본 팔레트를 그대로 사용합니다. 예: "#3366f2"
  brandColor: "",

  /* ---------- 연락처 ------------------------------------------------- */
  contact: {
    email: "hello@example.com",
    phone: "02-0000-0000",
    address: "서울특별시 ○○구 ○○로 00, 0층",
    hours: "평일 09:00 – 18:00 (점심 12:00 – 13:00)",
  },

  /* ---------- 소셜 — 비워 두면 푸터에서 자동 제외 --------------------- */
  social: {
    instagram: "",
    youtube: "",
    blog: "",
    kakao: "",
  },

  /* ---------- 사업자 정보 (푸터 하단 고지) ---------------------------- */
  business: {
    ceo: "대표자명",
    registrationNumber: "000-00-00000",
    mailOrderNumber: "",
    privacyOfficer: "",
  },

  /* ---------- 내비게이션 --------------------------------------------- */
  nav: [
    { label: "서비스", href: "#services" },
    { label: "소개", href: "#about" },
    { label: "포트폴리오", href: "#works" },
    { label: "문의", href: "#contact" },
  ],

  cta: {
    label: "상담 문의",
    href: "#contact",
  },

  /* ---------- 푸터 링크 칼럼 ----------------------------------------- */
  footerColumns: [
    {
      title: "서비스",
      links: [
        { label: "서비스 소개", href: "#services" },
        { label: "포트폴리오", href: "#works" },
      ],
    },
    {
      title: "회사",
      links: [
        { label: "회사 소개", href: "#about" },
        { label: "오시는 길", href: "#contact" },
      ],
    },
    {
      title: "정책",
      links: [
        { label: "이용약관", href: "/terms.html" },
        { label: "개인정보처리방침", href: "/privacy.html" },
      ],
    },
  ],

  /* ---------- SEO ----------------------------------------------------- */
  seo: {
    // 1200×630 권장. url 기준 상대경로도 허용됩니다.
    ogImage: "/assets/img/og-image.png",
    twitterCard: "summary_large_image",
    twitterSite: "",
    keywords: "",
    // 검색엔진 소유 확인 코드 (콘솔에서 발급받은 content 값만)
    googleSiteVerification: "",
    naverSiteVerification: "",
    // 준비 중인 사이트는 true 로 두어 색인 차단
    noindex: false,
  },

  /* ---------- 구조화 데이터 (schema.org) ------------------------------ */
  schema: {
    // "Organization" | "LocalBusiness" | "ProfessionalService" 등
    type: "LocalBusiness",
    // 오프라인 매장이 있을 때만 의미 있는 값들
    priceRange: "",
    geo: { latitude: "", longitude: "" },
  },

  /* ---------- 분석 도구 — ID 를 채우면 자동 삽입 ---------------------- */
  analytics: {
    gaMeasurementId: "", // 예: "G-XXXXXXXXXX"
  },
};
