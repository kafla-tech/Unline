/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        uni: {
          paper: "#F3EEE4",
          porcelain: "#FFFCF6",
          plum: "#352A3D",
          tea: "#C5CB83",
          rose: "#E8D5DA",
          bg: "#F3EEE4",
          sidebar: "#FFFCF6",
          surface: "#FFFCF6",
          card: "#FFFCF6",
          secondary: "#EFEAE0",
          border: "#E6DFD3",
          mint: "#C5CB83",
          yellow: "#A67C37",
          coral: "#A64B57",
          blue: "#566685",
          purple: "#6F5A82",
          text: "#352A3D",
          muted: "#7A6F82",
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
