/** РГР: конфігурація статичної збірки Tailwind CSS v3.4.17
 *  Збірка: tailwindcss -c tailwind.config.js -i src/tailwind.input.css -o css/tailwind.css --minify
 *  content охоплює і JS-файли, бо частину класів (стани полів, теми) додає JavaScript. */
module.exports = {
  darkMode: "class", // тема перемикається класом .dark на <html> (js/theme.js)
  content: ["./*.html", "./js/**/*.js"],
  theme: { extend: {} },
  plugins: [],
};
