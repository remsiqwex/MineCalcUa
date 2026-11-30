/* =============================================
   MineCalc UA — конвертер координат Верхній світ ↔ Незер (РГР)
   Vanilla JS в IIFE. Валідація регулярними виразами, обробка граничних випадків,
   збереження порталів у localStorage, копіювання команди /tp у буфер обміну.
   ============================================= */

(function () {
  "use strict";

  // ---------- 1. Константи гри ----------
  const SCALE = 8;
  const WORLD = {
    toNether:    { from: "Верхній світ", to: "Незер",        maxXZ: 29999984, minY: -64, maxY: 319 },
    toOverworld: { from: "Незер",        to: "Верхній світ", maxXZ: 3749998,  minY: 0,   maxY: 255 },
  };
  const NETHER_ROOF = 127;
  const STORAGE_KEY = "minecalc-portals";
  const MAX_PORTALS = 6;

  // Число: необов'язковий знак, до 8 цифр, необов'язкова дробова частина через крапку або кому
  const NUMBER_RE = /^[+-]?\d{1,8}(?:[.,]\d{1,4})?$/;
  // Швидке введення: «1250 64 -830», «1250, 64, -830», «/tp @s 1250 64 -830», «XYZ: 1250.5 / 64 / -830.7»
  const TRIPLE_RE = /([+-]?\d{1,8}(?:[.,]\d+)?)[\s,;/]+([+-]?\d{1,8}(?:[.,]\d+)?)[\s,;/]+([+-]?\d{1,8}(?:[.,]\d+)?)\s*$/;

  // ---------- 2. Елементи ----------
  const form = document.getElementById("nether-form");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const inputs = { x: $("nether-x"), y: $("nether-y"), z: $("nether-z") };
  const paste = $("nether-paste");
  const out = { x: $("nether-out-x"), y: $("nether-out-y"), z: $("nether-out-z") };
  const resultTitle = $("nether-result-title");
  const note = $("nether-note");
  const copyBtn = $("nether-copy");
  const copyStatus = $("nether-copy-status");
  const saveForm = $("portal-save");
  const nameInput = $("portal-name");
  const list = $("portals-list");
  const empty = $("portals-empty");
  const clearBtn = $("portals-clear");
  const fmt = new Intl.NumberFormat("uk-UA");

  let lastResult = null; // { direction, from: {x,y,z}, to: {x,y,z} }

  // ---------- 3. Стани полів ----------
  const NORMAL = ["border-gray-600", "hover:border-gray-400", "focus-visible:border-blue-400", "focus-visible:ring-blue-500/30"];
  const ERROR = ["border-red-500", "focus-visible:border-red-500", "focus-visible:ring-red-500/30"];

  function setError(input, message) {
    const box = $(input.id + "-error");
    input.classList.remove(...(message ? NORMAL : ERROR));
    input.classList.add(...(message ? ERROR : NORMAL));
    input.setAttribute("aria-invalid", message ? "true" : "false");
    box.textContent = message || "";
    box.classList.toggle("hidden", !message);
  }

  function direction() {
    return form.querySelector('input[name="direction"]:checked').value;
  }

  // ---------- 4. Валідація одного поля ----------
  function readCoord(key, rules) {
    const raw = inputs[key].value.trim().replace(/\s+/g, "");
    if (raw === "") return { error: "Вкажіть " + key.toUpperCase() };
    if (!NUMBER_RE.test(raw)) return { error: "Лише число, напр. -830 або 12.5" };
    const value = Number(raw.replace(",", "."));
    if (key === "y") {
      if (value < rules.minY || value > rules.maxY) return { error: "Y від " + rules.minY + " до " + rules.maxY };
    } else if (Math.abs(value) > rules.maxXZ) {
      return { error: "Межа світу: ±" + fmt.format(rules.maxXZ) };
    }
    return { value };
  }

  // ---------- 5. Бізнес-логіка ----------
  function convert(dir, c) {
    // Гравець стоїть у блоці floor(x): спочатку визначаємо блок, потім масштабуємо
    const bx = Math.floor(c.x), bz = Math.floor(c.z), by = Math.floor(c.y);
    if (dir === "toNether") return { x: Math.floor(bx / SCALE), y: by, z: Math.floor(bz / SCALE) };
    return { x: bx * SCALE, y: by, z: bz * SCALE };
  }

  function render() {
    const dir = direction();
    const rules = WORLD[dir];
    resultTitle.textContent = "Будуйте портал: " + rules.to;

    const coords = {};
    let ok = true;
    Object.keys(inputs).forEach((key) => {
      const r = readCoord(key, rules);
      setError(inputs[key], r.error);
      if (r.error) ok = false; else coords[key] = r.value;
    });

    if (!ok) {
      out.x.textContent = out.y.textContent = out.z.textContent = "—";
      note.textContent = "Виправте поля з помилками.";
      copyBtn.disabled = true;
      lastResult = null;
      return;
    }

    const res = convert(dir, coords);
    out.x.textContent = fmt.format(res.x);
    out.y.textContent = fmt.format(res.y);
    out.z.textContent = fmt.format(res.z);
    copyBtn.disabled = false;
    lastResult = { direction: dir, from: coords, to: res };

    const notes = [];
    if (dir === "toNether" && res.y > NETHER_ROOF) notes.push("Y вище стелі Незеру (127) — портал опиниться над бедроком.");
    if (dir === "toOverworld" && coords.y > NETHER_ROOF) notes.push("Вхідний портал над стелею Незеру — перевірте висоту.");
    if (dir === "toOverworld") notes.push("Портал у Верхньому світі шукається в радіусі 128 блоків від цієї точки.");
    else notes.push("Портал у Незері шукається в радіусі 16 блоків — будуйте якомога ближче до цієї точки.");
    if (!Number.isInteger(coords.x) || !Number.isInteger(coords.z)) notes.push("Дробові координати округлено вниз до блоку.");
    note.textContent = notes.join(" ");
  }

  // ---------- 6. Швидке введення ----------
  function handlePaste() {
    const text = paste.value.trim();
    if (text === "") { setError(paste, ""); return; }
    const m = text.match(TRIPLE_RE);
    if (!m) { setError(paste, "Не бачу трьох чисел X Y Z. Приклад: 1250 64 -830"); return; }
    setError(paste, "");
    inputs.x.value = m[1]; inputs.y.value = m[2]; inputs.z.value = m[3];
    render();
  }

  // ---------- 7. Копіювання команди ----------
  async function copyCommand() {
    if (!lastResult) return;
    const t = lastResult.to;
    const command = "/tp @s " + t.x + " " + t.y + " " + t.z;
    try {
      if (!navigator.clipboard) throw new Error("Clipboard API недоступний");
      await navigator.clipboard.writeText(command);
      copyStatus.textContent = "Скопійовано: " + command;
    } catch (error) {
      // HTTP-сторінка або заборона браузера — показуємо команду, щоб її можна було скопіювати вручну
      copyStatus.textContent = "Не вдалося скопіювати автоматично. Команда: " + command;
    }
  }

  // ---------- 8. Збережені портали ----------
  function loadPortals() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(data) ? data.filter((p) => p && typeof p.name === "string" && p.to && Number.isFinite(p.to.x)) : [];
    } catch (error) {
      return []; // зіпсований JSON або заборонений localStorage
    }
  }

  function savePortals(portals) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(portals));
      return true;
    } catch (error) {
      return false;
    }
  }

  function renderPortals() {
    const portals = loadPortals();
    empty.classList.toggle("hidden", portals.length > 0);
    clearBtn.classList.toggle("hidden", portals.length === 0);
    list.replaceChildren(...portals.map((p, index) => {
      const li = document.createElement("li");
      li.className = "flex items-start justify-between gap-3 rounded-[var(--radius-md)] bg-[var(--color-surface)] p-4";
      const info = document.createElement("div");
      const title = document.createElement("p");
      title.className = "font-semibold";
      title.textContent = p.name; // textContent — назва від користувача не виконується як HTML
      const coords = document.createElement("p");
      coords.className = "text-sm text-[var(--color-text-muted)]";
      coords.textContent = (p.direction === "toNether" ? "Незер: " : "Світ: ") + p.to.x + " / " + p.to.y + " / " + p.to.z;
      info.append(title, coords);
      const del = document.createElement("button");
      del.type = "button";
      del.className = "min-h-[44px] min-w-[44px] rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-accent)]";
      del.setAttribute("aria-label", "Видалити портал «" + p.name + "»");
      del.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>'; // статична розмітка без даних користувача
      del.addEventListener("click", () => {
        const next = loadPortals();
        next.splice(index, 1);
        savePortals(next);
        renderPortals();
      });
      li.append(info, del);
      return li;
    }));
  }

  function savePortal(event) {
    event.preventDefault();
    const name = nameInput.value.trim().replace(/\s+/g, " ");
    if (!lastResult) { setError(nameInput, "Спершу виправте координати."); return; }
    if (name.length < 2) { setError(nameInput, "Назва — щонайменше 2 символи."); return; }
    if (/[<>]/.test(name)) { setError(nameInput, "Без символів < і >."); return; }
    setError(nameInput, "");

    const portals = loadPortals();
    portals.unshift({ name, direction: lastResult.direction, to: lastResult.to });
    if (!savePortals(portals.slice(0, MAX_PORTALS))) {
      setError(nameInput, "Браузер заборонив збереження (приватний режим?).");
      return;
    }
    nameInput.value = "";
    renderPortals();
  }

  // ---------- 9. Події ----------
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("input", (e) => { if (e.target !== paste) render(); });
  form.addEventListener("change", render);
  paste.addEventListener("input", handlePaste);
  $("nether-swap").addEventListener("click", () => {
    const other = form.querySelector('input[name="direction"]:not(:checked)');
    // Результат стає новим входом: зручно перевірити зворотний перерахунок
    if (lastResult) { inputs.x.value = lastResult.to.x; inputs.y.value = lastResult.to.y; inputs.z.value = lastResult.to.z; }
    other.checked = true;
    render();
  });
  copyBtn.addEventListener("click", copyCommand);
  saveForm.addEventListener("submit", savePortal);
  clearBtn.addEventListener("click", () => {
    if (confirm("Видалити всі збережені портали?")) { savePortals([]); renderPortals(); }
  });

  render();
  renderPortals();
})();
