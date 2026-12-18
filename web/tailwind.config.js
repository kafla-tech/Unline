/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        uni: {
          paper: "#FFF5F8",
          porcelain: "#FFFFFF",
          plum: "#E91E78",
          tea: "#E91E78",
          rose: "#FCE4EC",
          bg: "#FFF5F8",
          sidebar: "#FFFFFF",
          surface: "#FFFFFF",
          card: "#FFFFFF",
          secondary: "#FFF0F5",
          border: "#F3CADA",
          accent: "#E91E78",
          accentHover: "#C2185B",
          mint: "#2E9E6B",
          yellow: "#E0A020",
          coral: "#D93F4C",
          blue: "#4F6FA8",
          purple: "#9C4D8C",
          text: "#2A1420",
          muted: "#7A5A68",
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
