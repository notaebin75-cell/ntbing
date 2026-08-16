/* ==========================================================================
   theme.js — 라이트/다크 테마 토글
   --------------------------------------------------------------------------
   상태는 3가지입니다.
     localStorage 미설정 → 시스템 설정(prefers-color-scheme)을 따름
     "light" / "dark"    → 사용자가 명시 고정 (html[data-theme]로 표기)

   깜빡임(FOUC) 방지를 위한 초기 적용은 index.html <head> 의 인라인
   스크립트가 담당하고, 이 파일은 토글 동작만 맡습니다.
   ========================================================================== */

(function () {
  "use strict";

  var STORAGE_KEY = "site-theme";
  var root = document.documentElement;
  var media = window.matchMedia("(prefers-color-scheme: dark)");

  function storedTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      // 시크릿 모드 등 저장소 접근이 막힌 환경 — 세션 한정으로 동작
      return null;
    }
  }

  function store(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      /* 저장 실패는 무시 */
    }
  }

  // 지금 화면에 실제로 보이는 테마
  function effectiveTheme() {
    var stored = storedTheme();
    if (stored === "light" || stored === "dark") return stored;
    return media.matches ? "dark" : "light";
  }

  // 브라우저 UI(모바일 주소창) 색을 현재 배경과 맞춰 줍니다.
  function syncThemeColor() {
    var meta = document.head.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    var bg = getComputedStyle(document.body || root)
      .getPropertyValue("background-color")
      .trim();
    if (bg) meta.setAttribute("content", bg);
  }

  // persist 를 false 로 두면 "시스템 설정 따름" 상태가 유지됩니다.
  // (초기 적용과 시스템 변경 반영은 저장하지 않아야 사용자가 직접 토글하기
  //  전까지 OS 설정을 계속 따라갑니다.)
  function apply(theme, persist) {
    root.setAttribute("data-theme", theme);
    if (persist) store(theme);
    syncThemeColor();
    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(theme === "dark"));
      button.setAttribute(
        "aria-label",
        theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"
      );
    });
  }

  function init() {
    apply(effectiveTheme(), false);

    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      button.addEventListener("click", function () {
        apply(effectiveTheme() === "dark" ? "light" : "dark", true);
      });
    });

    // 사용자가 직접 고른 적이 없을 때만 시스템 설정 변화를 따라갑니다.
    media.addEventListener("change", function () {
      if (!storedTheme()) apply(media.matches ? "dark" : "light", false);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
