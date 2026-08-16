/* ==========================================================================
   config.js — site.config.js 값을 실제 DOM(메타 태그·본문·푸터)에 반영
   --------------------------------------------------------------------------
   HTML 쪽 사용법
     <span data-site="contact.phone"></span>        → 텍스트 치환
     <a data-site-href="contact.email"></a>          → href 치환(mailto/tel 자동)
     <ul data-nav></ul>                              → 내비게이션 자동 생성
     <div data-footer-columns></div>                 → 푸터 링크 칼럼 생성
     <span data-year></span>                         → 현재 연도

   값이 비어 있으면 해당 요소는 건드리지 않거나(텍스트) 숨깁니다(링크·칼럼).
   ========================================================================== */

(function () {
  "use strict";

  var config = window.SITE_CONFIG;
  if (!config) {
    console.warn("[config] site.config.js 가 먼저 로드되지 않았습니다.");
    return;
  }

  /* ---------- 유틸 --------------------------------------------------- */

  // "contact.email" 같은 점 표기 경로로 중첩 값을 꺼냅니다.
  function get(path) {
    return path.split(".").reduce(function (acc, key) {
      return acc == null ? undefined : acc[key];
    }, config);
  }

  function isFilled(value) {
    return typeof value === "string" ? value.trim() !== "" : value != null;
  }

  // 상대경로를 config.url 기준 절대 URL 로 변환 (OG/canonical 은 절대 URL 필수)
  function absoluteUrl(value) {
    if (!isFilled(value)) return "";
    if (/^https?:\/\//i.test(value)) return value;
    var base = (config.url || "").replace(/\/+$/, "");
    return base + (value.charAt(0) === "/" ? "" : "/") + value;
  }

  function setMeta(selector, attr, value) {
    if (!isFilled(value)) return;
    var el = document.head.querySelector(selector);
    if (!el) {
      el = document.createElement("meta");
      // selector 형태: meta[name="..."] 또는 meta[property="..."]
      var parsed = selector.match(/\[(name|property)="([^"]+)"\]/);
      if (!parsed) return;
      el.setAttribute(parsed[1], parsed[2]);
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  }

  function setLink(rel, href) {
    if (!isFilled(href)) return;
    var el = document.head.querySelector('link[rel="' + rel + '"]');
    if (!el) {
      el = document.createElement("link");
      el.setAttribute("rel", rel);
      document.head.appendChild(el);
    }
    el.setAttribute("href", href);
  }

  /* ---------- 브랜드 색상 스케일 -------------------------------------- */

  function hexToRgb(hex) {
    var value = String(hex).trim().replace(/^#/, "");
    if (value.length === 3) {
      value = value
        .split("")
        .map(function (c) {
          return c + c;
        })
        .join("");
    }
    if (!/^[0-9a-f]{6}$/i.test(value)) return null;
    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
    ];
  }

  // base 색을 흰색/검정 쪽으로 선형 보간해 10단계 스케일을 만듭니다.
  function applyBrandColor(hex) {
    var rgb = hexToRgb(hex);
    if (!rgb) {
      console.warn("[config] brandColor 형식이 올바르지 않습니다:", hex);
      return;
    }

    // [단계, 혼합 대상(255=흰색 / 0=검정), 혼합 비율]
    var steps = [
      [50, 255, 0.92],
      [100, 255, 0.84],
      [200, 255, 0.7],
      [300, 255, 0.48],
      [400, 255, 0.24],
      [500, 255, 0],
      [600, 0, 0.12],
      [700, 0, 0.26],
      [800, 0, 0.38],
      [900, 0, 0.5],
    ];

    var root = document.documentElement;
    steps.forEach(function (step) {
      var mixed = rgb.map(function (channel) {
        return Math.round(channel + (step[1] - channel) * step[2]);
      });
      root.style.setProperty(
        "--brand-" + step[0],
        "rgb(" + mixed.join(" ") + ")"
      );
    });
  }

  /* ---------- 메타 / SEO ---------------------------------------------- */

  function applyMeta() {
    var pageTitle = document.title;
    // 개별 페이지에 title 이 없거나 플레이스홀더면 설정값으로 채웁니다.
    if (!isFilled(pageTitle) || pageTitle === "SITE_TITLE") {
      pageTitle = config.siteName + " — " + config.tagline;
      document.title = pageTitle;
    }

    var canonical = config.url.replace(/\/+$/, "") + location.pathname;
    var ogImage = absoluteUrl(config.seo && config.seo.ogImage);

    document.documentElement.setAttribute("lang", config.lang || "ko");

    setMeta('meta[name="description"]', "content", config.description);
    setMeta('meta[name="keywords"]', "content", config.seo.keywords);
    setMeta('meta[name="author"]', "content", config.legalName || config.siteName);
    setMeta('meta[name="application-name"]', "content", config.siteName);
    setLink("canonical", canonical);

    if (config.seo.noindex) {
      setMeta('meta[name="robots"]', "content", "noindex, nofollow");
    } else {
      setMeta('meta[name="robots"]', "content", "index, follow");
    }

    // Open Graph
    setMeta('meta[property="og:type"]', "content", "website");
    setMeta('meta[property="og:site_name"]', "content", config.siteName);
    setMeta('meta[property="og:title"]', "content", pageTitle);
    setMeta('meta[property="og:description"]', "content", config.description);
    setMeta('meta[property="og:url"]', "content", canonical);
    setMeta('meta[property="og:locale"]', "content", config.locale || "ko_KR");
    setMeta('meta[property="og:image"]', "content", ogImage);
    if (isFilled(ogImage)) {
      setMeta('meta[property="og:image:width"]', "content", "1200");
      setMeta('meta[property="og:image:height"]', "content", "630");
      setMeta('meta[property="og:image:alt"]', "content", config.siteName);
    }

    // Twitter / X
    setMeta(
      'meta[name="twitter:card"]',
      "content",
      config.seo.twitterCard || "summary_large_image"
    );
    setMeta('meta[name="twitter:title"]', "content", pageTitle);
    setMeta('meta[name="twitter:description"]', "content", config.description);
    setMeta('meta[name="twitter:image"]', "content", ogImage);
    setMeta('meta[name="twitter:site"]', "content", config.seo.twitterSite);

    // 검색엔진 소유 확인
    setMeta(
      'meta[name="google-site-verification"]',
      "content",
      config.seo.googleSiteVerification
    );
    setMeta(
      'meta[name="naver-site-verification"]',
      "content",
      config.seo.naverSiteVerification
    );
  }

  /* ---------- 구조화 데이터 ------------------------------------------- */

  function applySchema() {
    var contact = config.contact || {};
    var schema = config.schema || {};

    var data = {
      "@context": "https://schema.org",
      "@type": schema.type || "Organization",
      name: config.legalName || config.siteName,
      alternateName: config.siteName,
      description: config.description,
      url: config.url,
    };

    var ogImage = absoluteUrl(config.seo && config.seo.ogImage);
    if (isFilled(ogImage)) data.image = ogImage;
    if (isFilled(contact.email)) data.email = contact.email;
    if (isFilled(contact.phone)) data.telephone = contact.phone;
    if (isFilled(schema.priceRange)) data.priceRange = schema.priceRange;

    if (isFilled(contact.address)) {
      data.address = {
        "@type": "PostalAddress",
        streetAddress: contact.address,
        addressCountry: "KR",
      };
    }

    if (isFilled(schema.geo && schema.geo.latitude)) {
      data.geo = {
        "@type": "GeoCoordinates",
        latitude: schema.geo.latitude,
        longitude: schema.geo.longitude,
      };
    }

    var profiles = Object.keys(config.social || {})
      .map(function (key) {
        return config.social[key];
      })
      .filter(isFilled);
    if (profiles.length) data.sameAs = profiles;

    var script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(data, null, 2);
    document.head.appendChild(script);
  }

  /* ---------- 본문 바인딩 --------------------------------------------- */

  function applyTextBindings() {
    document.querySelectorAll("[data-site]").forEach(function (el) {
      var value = get(el.getAttribute("data-site"));
      if (isFilled(value)) el.textContent = value;
    });

    document.querySelectorAll("[data-site-href]").forEach(function (el) {
      var path = el.getAttribute("data-site-href");
      var value = get(path);

      if (!isFilled(value)) {
        // 값이 없는 연락처·소셜 링크는 노출하지 않습니다.
        var item = el.closest("li") || el;
        item.hidden = true;
        return;
      }

      if (/email$/i.test(path)) {
        el.href = "mailto:" + value;
      } else if (/phone$/i.test(path)) {
        el.href = "tel:" + value.replace(/[^\d+]/g, "");
      } else {
        el.href = value;
      }

      // 링크 텍스트가 비어 있으면 값 자체를 표시
      if (!isFilled(el.textContent)) el.textContent = value;
    });

    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  /* ---------- 내비게이션 / 푸터 생성 ---------------------------------- */

  function buildNav() {
    var items = config.nav || [];
    var cta = config.cta || {};

    document.querySelectorAll("[data-nav]").forEach(function (container) {
      container.innerHTML = "";

      items.forEach(function (item) {
        var link = document.createElement("a");
        link.className = "nav__link";
        link.href = item.href;
        link.textContent = item.label;
        container.appendChild(link);
      });

      if (isFilled(cta.label)) {
        var button = document.createElement("a");
        button.className = "btn btn--primary btn--sm";
        button.href = cta.href;
        button.textContent = cta.label;
        container.appendChild(button);
      }
    });
  }

  function buildFooterColumns() {
    var columns = config.footerColumns || [];

    document.querySelectorAll("[data-footer-columns]").forEach(function (host) {
      host.innerHTML = "";

      columns.forEach(function (column) {
        var wrapper = document.createElement("div");
        wrapper.className = "footer-col";

        var title = document.createElement("h2");
        title.className = "footer-col__title";
        title.textContent = column.title;
        wrapper.appendChild(title);

        var list = document.createElement("ul");
        list.className = "footer-col__list";
        (column.links || []).forEach(function (link) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = link.href;
          a.textContent = link.label;
          li.appendChild(a);
          list.appendChild(li);
        });

        wrapper.appendChild(list);
        host.appendChild(wrapper);
      });
    });
  }

  /* ---------- 분석 도구 ------------------------------------------------ */

  function applyAnalytics() {
    var id = config.analytics && config.analytics.gaMeasurementId;
    if (!isFilled(id)) return;

    var loader = document.createElement("script");
    loader.async = true;
    loader.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(loader);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer.push(arguments);
    };
    window.gtag("js", new Date());
    window.gtag("config", id);
  }

  /* ---------- 실행 ------------------------------------------------------ */

  // 메타·색상은 렌더 전에 적용해야 하므로 즉시 실행
  if (isFilled(config.brandColor)) applyBrandColor(config.brandColor);
  applyMeta();
  applySchema();
  applyAnalytics();

  // 본문 요소는 DOM 이 준비된 뒤
  function initDom() {
    buildNav();
    buildFooterColumns();
    applyTextBindings();

    // 생성된 내비게이션에 의존하는 스크립트(nav.js)를 위한 신호.
    // 플래그는 이 시점 이후에 로드된 스크립트도 상태를 알 수 있게 합니다.
    window.SITE_CONFIG_APPLIED = true;
    document.dispatchEvent(new CustomEvent("site:config-applied"));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDom);
  } else {
    initDom();
  }
})();
