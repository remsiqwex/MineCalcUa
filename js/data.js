/* =============================================
   MineCalc UA — рендеринг контенту з data/data.json (РГР)
   Каталог інструментів і відгуки завантажуються асинхронно (fetch + async/await)
   і будуються через DOM API (createElement + textContent, без innerHTML — захист від XSS).
   ============================================= */

(function () {
  "use strict";

  const DATA_URL = "data/data.json";
  const toolsList = document.querySelector("[data-tools-list]");
  const reviewsWrapper = document.querySelector("[data-reviews-list]");
  if (!toolsList && !reviewsWrapper) return; // на сторінці немає блоків для даних

  const SAFE_URL = /^[a-z0-9-]+\.html(#[a-z0-9-]+)?$/i; // лише внутрішні сторінки сайту
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;

  // Невеликий помічник для створення елементів
  function h(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  // ---------- 1. Завантаження з тайм-аутом ----------
  async function loadData() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(DATA_URL, { signal: controller.signal });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json(); // кине SyntaxError, якщо JSON зламаний
      if (!data || typeof data !== "object") throw new Error("Неправильний формат даних");
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---------- 2. Каталог інструментів ----------
  function renderTools(tools) {
    const valid = Array.isArray(tools) ? tools.filter((t) => t && isNonEmptyString(t.title)) : [];
    if (!valid.length) throw new Error("Каталог інструментів порожній");

    const items = valid.map((tool) => {
      const li = h("li");
      const available = tool.status === "available" && SAFE_URL.test(tool.url || "");
      const card = h(available ? "a" : "div", "tile" + (available ? "" : " tile--soon"));
      if (available) card.href = tool.url;

      const text = h("span", "flex flex-col gap-1");
      text.append(h("span", "tile__label", tool.title));
      if (isNonEmptyString(tool.description)) {
        text.append(h("span", "text-[length:var(--font-size-small)] font-normal text-[var(--color-text-muted)]", tool.description));
      }
      card.append(text);

      if (available) {
        const arrow = h("span", "tile__arrow");
        arrow.setAttribute("aria-hidden", "true");
        arrow.append(h("i", "fa-solid fa-arrow-right"));
        card.append(arrow);
      } else {
        card.append(h("span", "shrink-0 rounded-full border border-[var(--color-border)] px-3 py-1 text-xs text-[var(--color-text-muted)]", "Незабаром"));
      }
      li.append(card);
      return li;
    });
    toolsList.replaceChildren(...items);
  }

  // ---------- 3. Відгуки (слайди Swiper) ----------
  function renderStars(rating) {
    const value = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
    const wrap = h("span");
    wrap.setAttribute("role", "img");
    wrap.setAttribute("aria-label", "Оцінка " + value + " з 5");
    for (let i = 1; i <= 5; i++) {
      const star = h("i", i <= value ? "fa-solid fa-star" : "fa-regular fa-star");
      star.setAttribute("aria-hidden", "true");
      wrap.append(star);
    }
    return wrap;
  }

  function renderReviews(reviews) {
    const valid = Array.isArray(reviews)
      ? reviews.filter((r) => r && isNonEmptyString(r.author) && isNonEmptyString(r.text))
      : [];
    if (!valid.length) throw new Error("Немає відгуків");

    const slides = valid.map((review) => {
      const slide = h("div", "swiper-slide !h-auto");
      const article = h("article", "flex h-full flex-col gap-4 rounded-[var(--radius-md)] bg-[var(--color-surface)] p-6");

      const rating = h("p", "text-[var(--color-accent)]");
      rating.append(renderStars(review.rating));

      const quote = h("p", "flex-1 text-[var(--color-text-muted)]", "«" + review.text.trim() + "»");

      const footer = h("footer", "flex items-center gap-3");
      const avatar = h("span", "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg font-semibold text-white",
        isNonEmptyString(review.initials) ? review.initials.slice(0, 2) : review.author.slice(0, 2).toUpperCase());
      avatar.style.backgroundColor = HEX_COLOR.test(review.color || "") ? review.color : "#1d793b";
      avatar.setAttribute("aria-hidden", "true");

      const who = h("span");
      who.append(h("span", "block font-semibold", review.author));
      if (isNonEmptyString(review.edition)) {
        who.append(h("span", "block text-[length:var(--font-size-small)] text-[var(--color-text-muted)]", review.edition));
      }
      footer.append(avatar, who);

      article.append(rating, quote, footer);
      slide.append(article);
      return slide;
    });
    reviewsWrapper.replaceChildren(...slides);

    // Повідомляємо plugins.js, що слайди готові і можна запускати Swiper
    window.__reviewsRendered = true;
    document.dispatchEvent(new CustomEvent("reviews:rendered"));
  }

  // ---------- 4. Повідомлення про помилку з кнопкою «Спробувати ще раз» ----------
  function showError(container, message, asSlide) {
    const box = h(asSlide ? "div" : "li", "flex flex-col items-start gap-3 rounded-[var(--radius-md)] border border-red-500 p-5 text-[var(--color-text-muted)]");
    box.setAttribute("role", "alert");
    box.append(h("p", "", message));
    const retry = h("button", "rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-accent)]", "Спробувати ще раз");
    retry.type = "button";
    retry.addEventListener("click", init, { once: true });
    box.append(retry);
    container.replaceChildren(box);
  }

  async function init() {
    let data;
    try {
      data = await loadData();
    } catch (error) {
      console.error("data.json не завантажився:", error);
      let text = "Не вдалося завантажити дані. Перевірте з'єднання з інтернетом.";
      if (error.name === "AbortError") text = "Сервер відповідає надто довго. Перевірте з'єднання.";
      else if (error.name === "SyntaxError" || /^HTTP/.test(error.message)) text = "Дані тимчасово недоступні. Спробуйте пізніше.";
      if (toolsList) showError(toolsList, text, false);
      if (reviewsWrapper) showError(reviewsWrapper, text, true);
      return;
    }

    // Блоки рендеряться незалежно: помилка в одному не ламає інший
    if (toolsList) {
      try { renderTools(data.tools); } catch (error) { showError(toolsList, "Каталог інструментів тимчасово недоступний.", false); }
    }
    if (reviewsWrapper) {
      try { renderReviews(data.reviews); } catch (error) { showError(reviewsWrapper, "Відгуки тимчасово недоступні.", true); }
    }
  }

  init();
})();
