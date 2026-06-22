/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Themed via CSS variables (see src/index.css). RGB triplets + the
        // <alpha-value> placeholder keep Tailwind opacity utilities working.
        bg: "rgb(var(--bg) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        panel2: "rgb(var(--panel2) / <alpha-value>)",
        panel3: "rgb(var(--panel3) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        inksoft: "rgb(var(--inksoft) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        maroon: "rgb(var(--maroon) / <alpha-value>)",
        maroondk: "rgb(var(--maroondk) / <alpha-value>)",
        orange: "rgb(var(--orange) / <alpha-value>)",
        orangerow: "rgb(var(--orangerow) / <alpha-value>)",
        orangesoft: "rgb(var(--orangesoft) / <alpha-value>)",
        borderc: "rgb(var(--borderc) / <alpha-value>)",
        mapbg: "rgb(var(--mapbg) / <alpha-value>)",
        chip: "rgb(var(--chip) / <alpha-value>)",
        good: "rgb(var(--good) / <alpha-value>)",
        bad: "rgb(var(--bad) / <alpha-value>)",
      },
      fontFamily: {
        cinzel: ["Cinzel", "serif"],
        body: ["Spectral", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 6px 22px rgba(0,0,0,.35)",
      },
    },
  },
  plugins: [],
};
