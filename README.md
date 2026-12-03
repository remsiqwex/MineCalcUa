# MineCalc UA

Українськомовні калькулятори для гравців Minecraft: ресурси для будівель, координати порталів у Незері, затримки редстоуну. Без реклами, без реєстрації, з темною і світлою темою.

**Сайт:** https://minecraftcalculationua228.vercel.app/
**Репозиторій:** https://github.com/remsiqwex/MineCalcUa

Навчальний проєкт (розрахунково-графічна робота) з курсу «Веб-розробка та дизайн», НУ «Львівська політехніка», 2026. Не є офіційним продуктом Mojang / Microsoft.

## Функції

| Сторінка | Що робить |
|---|---|
| `index.html` | Головна: калькулятор ресурсів (блоки → стаки → шалкери), каталог інструментів і відгуки з `data.json`, галерея, відео, карта, 3D-модель |
| `nether.html` | Конвертер координат Верхній світ ↔ Незер (1:8), швидке введення з F3 / `/tp`, копіювання команди, збереження порталів у localStorage |
| `redstone.html` | Затримка ланцюга повторювачів і компараторів; підбір повторювачів під заданий час |
| `about.html` | Мета, аудиторія, технології, FAQ |
| `feedback.html` | Форма зворотного зв'язку з валідацією RegEx і модальним вікном |
| `privacy.html` | Політика конфіденційності |

Усі віджети обробляють граничні випадки: порожні поля, літери, від'ємні та дробові значення, вихід за межі світу, недоступний localStorage, збій завантаження `data.json`.

## Технології

- **HTML5** — семантична розмітка, ARIA, skip-link.
- **Tailwind CSS 3.4.17** — статична збірка (`css/tailwind.css`), mobile-first, `darkMode: "class"`.
- **CSS-змінні** (`css/style.css`) — дизайн-токени зі світлою і темною палітрою.
- **Vanilla JavaScript** — логіка віджетів, `fetch` + `async/await`, DOM API без `innerHTML` для даних.
- **Бібліотеки через CDN:** Swiper 11 (слайдер відгуків), Fancybox 5 (галерея), Typed.js 2 (заголовок), model-viewer 3.5 (3D), Font Awesome 6 (іконки), Google Fonts.
- **Vercel** — хостинг і Web Analytics. **GitHub Actions** — CI/CD.

## Структура

```
index.html, nether.html, redstone.html, about.html, feedback.html, privacy.html
css/style.css          — дизайн-токени, світла/темна палітри, BEM-компоненти
css/tailwind.css       — зібраний Tailwind (не редагувати вручну)
src/tailwind.input.css — вхідний файл збірки
tailwind.config.js     — конфігурація Tailwind (content, darkMode)
data/data.json         — каталог інструментів і відгуки (mock-дані)
js/theme.js            — перемикач теми + localStorage
js/data.js             — завантаження і рендер data.json
js/widget.js           — калькулятор ресурсів
js/nether.js           — конвертер координат Незеру
js/redstone.js         — калькулятор редстоуну
js/validation.js       — валідація форми зворотного зв'язку
js/plugins.js          — Swiper, Fancybox, Typed.js (після події load)
js/embeds.js           — фасади YouTube / Google Maps, лінивий model-viewer
js/motion.js           — моушн-ефекти (вимикаються з prefers-reduced-motion)
js/script.js           — мобільне меню
.github/workflows/deploy.yml — CI/CD
```

## Запуск локально

Сайт статичний, але `data.json` завантажується через `fetch`, тож потрібен HTTP-сервер (з `file://` не працює):

```bash
npx serve .            # або: python -m http.server 8000
```

Перезбірка Tailwind після зміни класів:

```bash
npx tailwindcss@3.4.17 -c tailwind.config.js -i src/tailwind.input.css -o css/tailwind.css --minify
```

## CI/CD

Після кожного `push` у `main` GitHub Actions:
1. перевіряє наявність файлів, валідність `vercel.json` і `data/data.json`;
2. перевіряє синтаксис усіх JS-файлів (`node --check`);
3. шукає биті внутрішні посилання;
4. забороняє Tailwind Play CDN і порівнює `css/tailwind.css` зі свіжою збіркою;
5. якщо все гаразд — деплоїть на Vercel (секрети `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
