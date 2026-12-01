/* =============================================
   MineCalc UA — перемикач темної / світлої теми (РГР)
   Клас .dark на <html> вмикає варіанти dark: у Tailwind і темні токени в style.css.
   Вибір зберігається в localStorage. Початкову тему ставить вбудований скрипт у <head>,
   щоб сторінка не «блимала» світлим фоном під час завантаження.
   ============================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "minecalc-theme";
  const root = document.documentElement;
  const button = document.querySelector("[data-theme-toggle]");
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  // localStorage може бути недоступний (приватний режим, заборона cookie) — тоді тема просто не запам'ятовується
  function saveTheme(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      console.warn("Не вдалося зберегти тему:", error.message);
    }
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    root.classList.toggle("dark", isDark);
    if (metaTheme) metaTheme.setAttribute("content", isDark ? "#121212" : "#fff7f9");
    if (button) {
      button.setAttribute("aria-pressed", String(isDark));
      button.setAttribute("aria-label", isDark ? "Увімкнути світлу тему" : "Увімкнути темну тему");
      button.title = button.getAttribute("aria-label");
    }
  }

  applyTheme(root.classList.contains("dark") ? "dark" : "light");

  if (button) {
    button.addEventListener("click", () => {
      const next = root.classList.contains("dark") ? "light" : "dark";
      applyTheme(next);
      saveTheme(next);
    });
  }

  // Якщо користувач ще не обирав тему вручну — стежимо за системною
  const media = window.matchMedia("(prefers-color-scheme: light)");
  media.addEventListener("change", (event) => {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (error) { /* ігноруємо */ }
    if (!saved) applyTheme(event.matches ? "light" : "dark");
  });
})();
