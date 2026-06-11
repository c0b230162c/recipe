import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"M PLUS Rounded 1c"', '"Kosugi Maru"', "sans-serif"],
      },
      colors: {
        primary: {
          50:  "#fdf5f0",
          100: "#fae5d8",
          200: "#f3c4a8",
          300: "#eba07a",
          400: "#e09572",
          500: "#da8660",  // ホームヘッダーのベースカラー
          600: "#c4724f",
          700: "#a35d3c",
          800: "#7a4229",
          900: "#5c3020",
        },
      },
    },
  },
  plugins: [],
};

export default config;
