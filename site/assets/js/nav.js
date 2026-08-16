/* ==========================================================================
   nav.js — 모바일 드로어 / 헤더 스크롤 상태 / 현재 섹션 표시
   --------------------------------------------------------------------------
   내비게이션 링크는 config.js 가 site.config.js 를 읽어 생성하므로,
   이 스크립트는 config.js 다음에 로드되어야 합니다.
   ========================================================================== */

(function () {
  "use strict";

  var DESKTOP_QUERY = "(min-width: 861px)"; // layout.css 의 드로어 분기점과 동일

  function initDrawer() {
    var toggle = document.querySelector("[data-nav-toggle]");
    var nav = document.querySelector("[data-nav]");
    if (!toggle || !nav) return;

    var backdrop = document.querySelector("[data-nav-backdrop]");
    var desktop = window.matchMedia(DESKTOP_QUERY);

    function isOpen() {
      return document.body.classList.contains("nav-open");
    }

    function open() {
      document.body.classList.add("nav-open");
      toggle.setAttribute("aria-expanded", "true");
      var first = nav.querySelector("a, button");
      if (first) first.focus();
    }

    function close(restoreFocus) {
      document.body.classList.remove("nav-open");
      toggle.setAttribute("aria-expanded", "false");
      if (restoreFocus) toggle.focus();
    }

    toggle.addEventListener("click", function () {
      if (isOpen()) close(false);
      else open();
    });

    if (backdrop) {
      backdrop.addEventListener("click", function () {
        close(false);
      });
    }

    // 링크를 누르면 해당 섹션으로 이동하며 드로어를 닫습니다.
    nav.addEventListener("click", function (event) {
      if (event.target.closest("a") && isOpen()) close(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen()) close(true);
    });

    // 데스크톱 폭으로 넓어지면 드로어 상태(스크롤 잠금 포함)를 해제
    desktop.addEventListener("change", function (event) {
      if (event.matches && isOpen()) close(false);
    });
  }

  function initHeaderScroll() {
    var header = document.querySelector("[data-header]");
    if (!header) return;

    var ticking = false;

    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
      },
      { passive: true }
    );

    update();
  }

  // 화면에 보이는 섹션에 해당하는 내비 링크를 강조 (scrollspy)
  function initScrollSpy() {
    var nav = document.querySelector("[data-nav]");
    if (!nav || !("IntersectionObserver" in window)) return;

    var links = Array.prototype.filter.call(
      nav.querySelectorAll('a[href^="#"]'),
      function (link) {
        return link.getAttribute("href").length > 1;
      }
    );
    if (!links.length) return;

    var sections = links
      .map(function (link) {
        var section = document.querySelector(link.getAttribute("href"));
        return section ? { link: link, section: section } : null;
      })
      .filter(Boolean);
    if (!sections.length) return;

    var visible = new Set();
    var header = document.querySelector("[data-header]");

    function highlight() {
      var candidates = sections.filter(function (entry) {
        return visible.has(entry.section);
      });
      // 섹션 사이 여백 등으로 아무것도 걸리지 않으면 직전 표시를 유지합니다.
      if (!candidates.length) return;

      // 고정 헤더 바로 아래를 기준선으로 두고, 그 선을 지난 섹션 중
      // 가장 마지막(=가장 아래) 것을 현재 위치로 봅니다.
      var line = (header ? header.offsetHeight : 64) + 16;
      var current = null;

      candidates.forEach(function (entry) {
        if (entry.section.getBoundingClientRect().top <= line) current = entry;
      });
      if (!current) current = candidates[0];

      sections.forEach(function (entry) {
        if (entry === current) entry.link.setAttribute("aria-current", "true");
        else entry.link.removeAttribute("aria-current");
      });
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        });
        highlight();
      },
      { threshold: 0 }
    );

    sections.forEach(function (entry) {
      observer.observe(entry.section);
    });

    // 섹션이 화면에 들어온 뒤 기준선을 지나는 순간에는 observer 가 다시 울리지
    // 않으므로, 스크롤 중에도 rAF 로 한 번씩 다시 계산합니다.
    var ticking = false;
    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          highlight();
          ticking = false;
        });
      },
      { passive: true }
    );
  }

  function init() {
    initDrawer();
    initHeaderScroll();
    initScrollSpy();
  }

  // 내비게이션 링크는 config.js 가 생성하므로 그 완료 신호를 기다립니다.
  // (defer 스크립트는 DOMContentLoaded 보다 먼저 실행되어, 단순히 readyState 만
  //  보면 링크가 아직 없는 시점에 초기화되어 스크롤 표시가 동작하지 않습니다.)
  if (window.SITE_CONFIG_APPLIED) {
    init();
  } else if (window.SITE_CONFIG) {
    document.addEventListener("site:config-applied", init, { once: true });
  } else if (document.readyState === "loading") {
    // config.js 를 쓰지 않고 링크를 직접 작성한 페이지용 폴백
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
