/* =============================================
   MineCalc UA — калькулятор затримок редстоуну (РГР)
   Режим «chain»: повторювачі + компаратори → час.
   Режим «target»: час → мінімальна кількість повторювачів і положення останнього.
   ============================================= */

(function () {
  "use strict";

  const TICK_SECONDS = 0.1;     // 1 редстоун-такт = 0,1 с
  const GAME_TICKS_PER_RT = 2;  // 1 редстоун-такт = 2 ігрові такти
  const MAX_REPEATER_TICKS = 4;
  const INT_RE = /^\d{1,4}$/;                 // ціле невід'ємне число
  const SECONDS_RE = /^\d{1,3}(?:[.,]\d{1,2})?$/; // 2 | 2,5 | 2.55

  const form = document.getElementById("rs-form");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const el = {
    repeaters: $("rs-repeaters"), ticks: $("rs-ticks"), comparators: $("rs-comparators"), seconds: $("rs-seconds"),
    label: $("rs-out-label"), main: $("rs-out-main"), list: $("rs-out-list"), note: $("rs-note"),
  };
  const fmt = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });

  const NORMAL = ["border-gray-600", "hover:border-gray-400", "focus-visible:border-blue-400", "focus-visible:ring-blue-500/30"];
  const ERROR = ["border-red-500", "focus-visible:border-red-500", "focus-visible:ring-red-500/30"];

  function setError(input, message) {
    input.classList.remove(...(message ? NORMAL : ERROR));
    input.classList.add(...(message ? ERROR : NORMAL));
    input.setAttribute("aria-invalid", message ? "true" : "false");
    const box = $(input.id + "-error");
    box.textContent = message || "";
    box.classList.toggle("hidden", !message);
  }

  function readInt(input, min, max, label) {
    const raw = input.value.trim();
    if (raw === "") return { error: "Вкажіть кількість " + label };
    if (!INT_RE.test(raw)) return { error: "Ціле число від " + min + " до " + max };
    const value = Number(raw);
    if (value < min || value > max) return { error: "Від " + min + " до " + max };
    return { value };
  }

  function row(term, value) {
    const div = document.createElement("div");
    div.className = "flex justify-between gap-4";
    const dt = document.createElement("dt");
    dt.className = "text-[var(--color-text-muted)]";
    dt.textContent = term;
    const dd = document.createElement("dd");
    dd.className = "text-right font-semibold";
    dd.textContent = value;
    div.append(dt, dd);
    return div;
  }

  function showEmpty(message) {
    el.main.textContent = "—";
    el.list.replaceChildren();
    el.note.textContent = message;
  }

  // ---------- Режим 1 ----------
  function calcChain() {
    el.label.textContent = "Затримка ланцюга";
    const rep = readInt(el.repeaters, 0, 1000, "повторювачів");
    const cmp = readInt(el.comparators, 0, 1000, "компараторів");
    setError(el.repeaters, rep.error);
    setError(el.comparators, cmp.error);
    if (rep.error || cmp.error) return showEmpty("Виправте поля з помилками.");

    const ticks = Number(el.ticks.value);
    if (![1, 2, 3, 4].includes(ticks)) return showEmpty("Невідоме положення повторювача.");
    if (rep.value + cmp.value === 0) return showEmpty("Додайте хоча б один повторювач або компаратор.");

    const rt = rep.value * ticks + cmp.value;
    el.main.textContent = fmt.format(rt * TICK_SECONDS) + " с";
    el.list.replaceChildren(
      row("Редстоун-тактів", fmt.format(rt)),
      row("Ігрових тактів", fmt.format(rt * GAME_TICKS_PER_RT)),
      row("Блоків ланцюга", fmt.format(rep.value + cmp.value))
    );
    el.note.textContent = rt > 600 ? "Довше хвилини — для таких затримок зручніше годинник на хопері." : "";
  }

  // ---------- Режим 2 ----------
  function calcTarget() {
    el.label.textContent = "Потрібно повторювачів";
    const raw = el.seconds.value.trim();
    let error = "";
    let seconds = 0;
    if (raw === "") error = "Вкажіть час у секундах";
    else if (!SECONDS_RE.test(raw)) error = "Число, напр. 2,5";
    else {
      seconds = Number(raw.replace(",", "."));
      if (seconds < 0.1) error = "Мінімум 0,1 с (1 такт)";
      else if (seconds > 120) error = "Максимум 120 с";
    }
    setError(el.seconds, error);
    if (error) return showEmpty("Виправте поле з помилкою.");

    // ціла кількість тактів; toFixed прибирає похибку float (0.15 / 0.1 = 1.4999…)
    const rt = Math.round(Number((seconds / TICK_SECONDS).toFixed(6)));
    const count = Math.ceil(rt / MAX_REPEATER_TICKS);
    const last = rt - (count - 1) * MAX_REPEATER_TICKS;          // 1..4

    el.main.textContent = fmt.format(count);
    const rows = [row("Редстоун-тактів", fmt.format(rt))];
    if (count === 1) rows.push(row("Положення", last + " " + (last === 1 ? "такт" : "такти")));
    else {
      rows.push(row("На 4 такти", fmt.format(count - 1) + " шт."));
      rows.push(row("Останній", last + " " + (last === 1 ? "такт" : "такти")));
    }
    el.list.replaceChildren(...rows);

    const exact = Math.abs(rt * TICK_SECONDS - seconds) < 1e-9;
    el.note.textContent = exact ? "" : "Затримку округлено до " + fmt.format(rt * TICK_SECONDS) + " с — редстоун рахує кроками по 0,1 с.";
  }

  function render() {
    const mode = form.querySelector('input[name="mode"]:checked').value;
    form.querySelectorAll("[data-mode]").forEach((block) => {
      const active = block.dataset.mode === mode;
      block.classList.toggle("hidden", !active);
      block.classList.toggle(block.dataset.mode === "chain" ? "grid" : "flex", active);
    });
    if (mode === "chain") calcChain(); else calcTarget();
  }

  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  render();
})();
