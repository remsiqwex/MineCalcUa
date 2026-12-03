/* =============================================
   MineCalc UA — моушн-ефекти (РГР). Vanilla JS, без бібліотек.
   1) вибух «кубиків» під кліком; 2) 3D-нахил карток за курсором;
   3) поява блоків під час прокрутки; 4) «підстрибування» результатів;
   5) пелюстки (світла тема) / світлячки (темна) у hero.
   Якщо в системі вимкнено анімації (prefers-reduced-motion), нічого не запускається.
   ============================================= */

(function () {
  "use strict";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("animate" in Element.prototype)) return;

  const root = document.documentElement;
  const isDark = () => root.classList.contains("dark");
  const rand = (min, max) => min + Math.random() * (max - min);
  const PALETTE = {
    dark: ["#ff5e97", "#ff9dc0", "#228c45", "#46c46f", "#ffd866"],
    light: ["#e8799b", "#f7a8c0", "#1d793b", "#57a773", "#ffffff"],
  };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // ---------- 1. Вибух кубиків під кліком ----------
  const CLICKABLE = "a, button, label, summary, select, input, .tile";
  let alive = 0; // обмеження, щоб швидкі кліки не засмітили сторінку

  function burst(x, y, count, power) {
    const colors = PALETTE[isDark() ? "dark" : "light"];
    for (let i = 0; i < count && alive < 90; i++) {
      const bit = document.createElement("span");
      const size = rand(5, 11);
      bit.className = "motion-bit";
      bit.setAttribute("aria-hidden", "true");
      bit.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${pick(colors)}`;
      document.body.append(bit);
      alive++;

      const angle = rand(0, Math.PI * 2);
      const dist = rand(0.4, 1) * power;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - power * 0.35;
      const spin = rand(-360, 360);
      bit.animate([
        { transform: "translate(0,0) rotate(0) scale(1)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${spin}deg) scale(1)`, opacity: 1, offset: 0.45, easing: "ease-in" },
        { transform: `translate(${dx * 1.25}px,${dy + power * 1.1}px) rotate(${spin * 1.6}deg) scale(0.3)`, opacity: 0 },
      ], { duration: rand(600, 950), easing: "cubic-bezier(.15,.8,.4,1)" }).finished
        .catch(() => {})
        .then(() => { bit.remove(); alive--; });
    }
  }

  document.addEventListener("pointerdown", (event) => {
    if (event.button) return; // лише основна кнопка / дотик
    const target = event.target.closest(CLICKABLE);
    burst(event.clientX, event.clientY, target ? 14 : 5, target ? 70 : 38);

    const soon = event.target.closest(".tile--soon");
    if (soon) { // інструмент ще не готовий — «відмовляється» хитанням
      soon.animate([{ translate: "0" }, { translate: "-7px" }, { translate: "6px" }, { translate: "-4px" }, { translate: "0" }], { duration: 360 });
    }
  });

  // Логотип прокручується, коли на нього наводять
  document.querySelectorAll('header a[href="index.html"] img').forEach((logo) => {
    logo.parentElement.addEventListener("pointerenter", () => {
      logo.animate([{ transform: "rotate(0) scale(1)" }, { transform: "rotate(180deg) scale(1.2)" }, { transform: "rotate(360deg) scale(1)" }], { duration: 700, easing: "ease-in-out" });
    });
  });

  // ---------- 2. 3D-нахил карток (лише миша) ----------
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const TILT = ".tile:not(.tile--soon), .tools article, main > section article:not(.swiper article), [data-fancybox], main li.border, .benefits__item";
    let current = null;

    const reset = (el) => {
      el.style.transition = "transform .45s cubic-bezier(.2,1.6,.4,1)";
      el.style.transform = "";
    };

    document.addEventListener("pointermove", (event) => {
      const card = event.target.closest(TILT);
      if (current && current !== card) { reset(current); current = null; }
      if (!card) return;
      current = card;
      const box = card.getBoundingClientRect();
      const px = (event.clientX - box.left) / box.width - 0.5;
      const py = (event.clientY - box.top) / box.height - 0.5;
      card.style.transition = "transform .12s ease-out";
      card.style.transform = `perspective(700px) rotateX(${(-py * 12).toFixed(2)}deg) rotateY(${(px * 12).toFixed(2)}deg) scale(1.03)`;
    }, { passive: true });
    document.addEventListener("pointerleave", () => { if (current) { reset(current); current = null; } });
  }

  // ---------- 3. Поява блоків (під час прокрутки та при відкритті внутрішніх сторінок) ----------
  const BLOCKS = ".benefits__intro, .benefits__item, .tools li, main > section:not(.hero) > :not(.sr-only):not(.swiper), main article:not(.swiper article), main details, main > section:not(.hero), main > div > *";
  // лише «листки»: якщо в блоці є менші блоки, анімуються вони, а не обгортка
  const blocks = [...document.querySelectorAll(BLOCKS)].filter((el) => !el.querySelector(BLOCKS) && !el.closest(".hero, .swiper, .sr-only"));

  // На сторінках без hero видимі блоки «вискакують» по черзі (без прозорості, щоб не псувати LCP)
  if (!document.querySelector(".hero")) {
    [...document.querySelectorAll("main h1"), ...blocks]
      .filter((el) => el.getBoundingClientRect().top < window.innerHeight)
      .forEach((el, i) => el.animate([{ translate: "0 44px", scale: 0.94 }, { translate: "0 0", scale: 1 }],
        { duration: 600, delay: Math.min(i, 8) * 90, easing: "cubic-bezier(.2,1.5,.4,1)", fill: "backwards" }));
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.filter((entry) => entry.isIntersecting).forEach((entry, index) => {
        observer.unobserve(entry.target);
        entry.target.style.animationDelay = Math.min(index, 5) * 80 + "ms";
        entry.target.classList.replace("motion-wait", "motion-in");
      });
    }, { rootMargin: "0px 0px -40px" });

    blocks.forEach((el) => {
      // ховаємо лише те, що ще нижче екрана: видиме не блимає і не псує LCP
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add("motion-wait");
      observer.observe(el);
      el.addEventListener("animationend", (event) => {
        if (event.target !== el) return;
        el.classList.remove("motion-in");
        el.style.animationDelay = "";
      });
    });

    // Страховка: після зупинки прокрутки (або переходу за якорем / клавішею Tab) на екрані не лишається прихованого
    let timer = 0;
    const revealPassed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        document.querySelectorAll(".motion-wait").forEach((el) => {
          if (el.getBoundingClientRect().top < window.innerHeight) {
            observer.unobserve(el);
            el.classList.replace("motion-wait", "motion-in");
          }
        });
      }, 150);
    };
    window.addEventListener("scroll", revealPassed, { passive: true });
    window.addEventListener("resize", revealPassed, { passive: true });
    document.addEventListener("focusin", revealPassed);
  }

  // ---------- 4. Результат «підстрибує», коли змінюється ----------
  document.querySelectorAll("#calc-total, #calc-stacks, #calc-shulkers, #nether-out-x, #nether-out-y, #nether-out-z, #rs-out-main").forEach((el) => {
    let last = el.textContent;
    new MutationObserver(() => {
      if (el.textContent === last) return;
      last = el.textContent;
      el.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 0.97 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  // ---------- 5. Пелюстки / світлячки в hero ----------
  function startParticles() {
    const hero = document.querySelector(".hero");
    const host = hero || document.body; // без hero пелюстки летять тлом усієї сторінки
    const width = () => (hero ? hero.clientWidth : root.clientWidth);
    const height = () => (hero ? hero.clientHeight : window.innerHeight);
    if (!("IntersectionObserver" in window)) return;

    const canvas = document.createElement("canvas");
    canvas.className = hero ? "motion-canvas" : "motion-canvas motion-canvas--page";
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    const ctx = canvas.getContext("2d");
    const mouse = { x: -999, y: -999 };
    let items = [];
    let frame = 0;
    let visible = false;

    const spawn = () => ({
      x: rand(0, canvas.width), y: rand(0, canvas.height), size: rand(4, 9),
      vx: rand(-0.7, -0.15), vy: rand(0.35, 0.95), phase: rand(0, 6.28), color: Math.floor(rand(0, 3)),
    });

    function resize() {
      canvas.width = width();
      canvas.height = height();
      items = Array.from({ length: canvas.width < 700 ? 16 : hero ? 34 : 28 }, spawn);
    }

    function draw(time) {
      frame = 0;
      if (!visible || document.hidden) return;
      const dark = isDark();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of items) {
        // пелюстки тікають від курсора
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 90 && d > 0) { p.x += (dx / d) * 2.6; p.y += (dy / d) * 2.6; }

        if (dark) {
          p.x += Math.sin(time / 1400 + p.phase) * 0.5;
          p.y -= p.vy * 0.35;
          ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(time / 700 + p.phase));
          ctx.fillStyle = "#ffd866";
          ctx.fillRect(p.x, p.y, p.size * 0.5, p.size * 0.5);
        } else {
          p.x += p.vx + Math.sin(time / 900 + p.phase) * 0.4;
          p.y += p.vy;
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = ["#e8799b", "#f29bb7", "#fbc4d4"][p.color];
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(time / 1100 + p.phase);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
          ctx.restore();
        }
        if (p.y > canvas.height + 12) { p.y = -10; p.x = rand(0, canvas.width); }
        if (p.y < -12) { p.y = canvas.height + 10; p.x = rand(0, canvas.width); }
        if (p.x < -12) p.x = canvas.width + 10;
        if (p.x > canvas.width + 12) p.x = -10;
      }
      frame = requestAnimationFrame(draw);
    }

    const run = () => { if (!frame) frame = requestAnimationFrame(draw); };
    new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }).observe(host);
    const fit = () => { if (canvas.width !== width() || canvas.height !== height()) resize(); };
    window.addEventListener("resize", fit, { passive: true });
    new ResizeObserver(fit).observe(host);
    document.addEventListener("visibilitychange", run);
    host.addEventListener("pointermove", (event) => {
      const box = canvas.getBoundingClientRect();
      mouse.x = event.clientX - box.left;
      mouse.y = event.clientY - box.top;
    }, { passive: true });
    host.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
  }

  // Декор запускаємо, коли сторінка вже завантажена і браузер вільний
  const later = () => ("requestIdleCallback" in window ? requestIdleCallback(startParticles, { timeout: 3000 }) : setTimeout(startParticles, 1200));
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
})();
