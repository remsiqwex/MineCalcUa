/* =============================================
   MineCalc UA — ініціалізація сторонніх плагінів (ЛР №10)
   Swiper.js v11, Fancybox v5, Typed.js — Vanilla JS, без jQuery.
   ============================================= */

/* РГР: кожна бібліотека завантажується лише тоді, коли вона потрібна:
   Swiper — коли блок відгуків наближається до екрана, Fancybox — коли наближається галерея,
   Typed.js — коли браузер вільний після завантаження сторінки.
   Так на першому екрані немає важкого стороннього JS, і головний потік не блокується (Lighthouse TBT). */
const CDN = {
  swiper: {
    css: "https://cdn.jsdelivr.net/npm/swiper@11.1.14/swiper-bundle.min.css",
    js: "https://cdn.jsdelivr.net/npm/swiper@11.1.14/swiper-bundle.min.js",
  },
  fancybox: {
    css: "https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0.36/dist/fancybox/fancybox.css",
    js: "https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0.36/dist/fancybox/fancybox.umd.js",
  },
  typed: { js: "https://cdn.jsdelivr.net/npm/typed.js@2.0.12/lib/typed.min.js" },
};

// Якщо користувач вимкнув анімації в системі, не запускаємо автопрокрутку та ефект друку
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function loadPlugin(name) {
  const lib = CDN[name];
  if (lib.css) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = lib.css;
    document.head.appendChild(link);
  }
  return loadScript(lib.js).catch(() => console.warn(name + " не завантажився з CDN"));
}

// Викликає callback, коли елемент за 300 px від видимої області (один раз)
function whenNear(selector, callback) {
  const el = document.querySelector(selector);
  if (!el) return;
  if (!("IntersectionObserver" in window)) { callback(); return; }
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      callback();
    }
  }, { rootMargin: "300px" });
  observer.observe(el);
}

// Викликає callback після події load, коли браузер вільний
function whenIdle(callback) {
  const run = () => ("requestIdleCallback" in window ? requestIdleCallback(callback, { timeout: 4000 }) : setTimeout(callback, 2000));
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
}

// ---------- Swiper: слайди рендерить js/data.js, тому чекаємо ще й події reviews:rendered ----------
whenNear(".reviews-swiper", () => {
  loadPlugin("swiper").then(() => {
    if (window.__reviewsRendered) initSwiper(reduceMotion);
    else document.addEventListener("reviews:rendered", () => initSwiper(reduceMotion), { once: true });
  });
});

// ---------- Fancybox: галерея ----------
let fancyboxReady = null;
const loadGallery = () => fancyboxReady || (fancyboxReady = loadPlugin("fancybox").then(initGallery));
whenNear("[data-fancybox]", loadGallery);
// Клік по фото раніше, ніж Fancybox довантажився: не переходимо на файл, а відкриваємо галерею після завантаження
document.addEventListener("click", (event) => {
  const link = event.target.closest("[data-fancybox]");
  if (!link || typeof Fancybox !== "undefined") return;
  event.preventDefault();
  loadGallery().then(() => { if (typeof Fancybox !== "undefined") link.click(); else window.location.href = link.href; });
});

// ---------- Typed.js: ефект друку в заголовку ----------
if (!reduceMotion && document.querySelector("#typed-text")) {
  whenIdle(() => loadPlugin("typed").then(() => initTyped(reduceMotion)));
}
function initSwiper(reduceMotion) {
  if (typeof Swiper !== "undefined") {
    new Swiper(".reviews-swiper", {
      loop: true,              // після останнього слайда — знову перший
      spaceBetween: 30,        // відстань між картками, px
      speed: 600,              // тривалість анімації переходу, мс
      grabCursor: true,        // курсор-«рука» підказує, що можна тягнути
      autoplay: reduceMotion ? false : {
        delay: 3500,           // пауза між перемиканнями, мс
        disableOnInteraction: false,
        pauseOnMouseEnter: true,
      },
      pagination: {
        el: ".reviews-swiper .swiper-pagination",
        clickable: true,
      },
      navigation: {
        prevEl: ".reviews-prev",
        nextEl: ".reviews-next",
      },
      keyboard: { enabled: true, onlyInViewport: true },
      a11y: {
        prevSlideMessage: "Попередній відгук",
        nextSlideMessage: "Наступний відгук",
        paginationBulletMessage: "Перейти до відгуку {{index}}",
      },
      // Адаптивність: скільки карток видно на різній ширині екрана
      breakpoints: {
        320: { slidesPerView: 1 },
        768: { slidesPerView: 2 },
        1024: { slidesPerView: 3 },
      },
    });
  } else {
    console.warn("Swiper не завантажився з CDN");
  }
}

function initGallery() {
  // ---------- 2. Fancybox: галерея «Натхнення для будівель» ----------
  if (typeof Fancybox !== "undefined") {
    Fancybox.bind("[data-fancybox='builds']", {
      Carousel: { transition: "fade" },      // плавна зміна фото
      Images: { Panzoom: { maxScale: 3 } },  // зум до 300 %
      Thumbs: { type: "classic" },           // мініатюри знизу
      l10n: {
        CLOSE: "Закрити",
        NEXT: "Далі",
        PREV: "Назад",
        TOGGLE_ZOOM: "Збільшити",
        TOGGLE_THUMBS: "Мініатюри",
        TOGGLE_SLIDESHOW: "Слайдшоу",
        TOGGLE_FULLSCREEN: "На весь екран",
        DOWNLOAD: "Завантажити",
      },
    });
  } else {
    console.warn("Fancybox не завантажився з CDN");
  }
}

function initTyped(reduceMotion) {
  // ---------- 3. Typed.js: ефект друку в головному заголовку ----------
  if (typeof Typed !== "undefined" && !reduceMotion && document.querySelector("#typed-text")) {
    new Typed("#typed-text", {
      strings: ["українською", "для Java та Bedrock", "без реклами", "для твоїх будівель"],
      typeSpeed: 50,
      backSpeed: 30,
      backDelay: 1800,
      loop: true,
    });
  }
}
