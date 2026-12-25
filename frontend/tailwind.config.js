/** @type {import('tailwindcss').Config} */
// Colors are CSS variables (set in src/index.css and by the settings) so the theme,
// accent and gain colors can change at runtime without rebuilding.
const themed = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bg: themed("bg"),
        surface: themed("surface"),
        raised: themed("raised"),
        line: themed("line"),
        fg: themed("fg"),
        muted: themed("muted"),
        faint: themed("faint"),
        accent: themed("accent"),
        up: themed("up"),
        down: themed("down"),
        "on-accent": themed("on-accent"),
        rail: themed("rail"),
        "rail-raised": themed("rail-raised"),
        "rail-fg": themed("rail-fg"),
        "rail-muted": themed("rail-muted"),
        brass: themed("brass"),
      },
      fontFamily: {
        sans: ["Source Sans 3", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      fontSize: { "2xs": ["0.6875rem", "1rem"] },
    },
  },
  plugins: [],
};
