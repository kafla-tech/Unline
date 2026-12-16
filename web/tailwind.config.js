/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        uni: {
          bg: "#0A0D16",
          sidebar: "#111725",
          surface: "#111725",
          card: "#151E2D",
          secondary: "#1A2638",
          border: "#273247",
          mint: "#63E6C2",
          yellow: "#F3CB75",
          coral: "#FF8C91",
          blue: "#6B91FF",
          purple: "#A58BFF",
          text: "#F3F6FF",
          muted: "#8F9BB1",
        },
      },
      fontFamily: {
        sans: ["DM Sans", "Manrope", "system-ui", "sans-serif"],
        display: ["Manrope", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
