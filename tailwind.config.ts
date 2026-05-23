import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        peach: {
          50: "#FFF8F3",
          100: "#FFE8D6",
          200: "#FFD4B0",
          300: "#FFBF8A",
          400: "#FFA764",
          500: "#FF8F3E",
          600: "#E5762A",
        },
        mint: {
          50: "#F0FAF1",
          100: "#C8E6C9",
          200: "#A5D6A7",
          300: "#81C784",
          400: "#66BB6A",
          500: "#4CAF50",
        },
        sky: {
          50: "#F0F9FF",
          100: "#B3E5FC",
          200: "#81D4FA",
          300: "#4FC3F7",
          400: "#29B6F6",
          500: "#03A9F4",
        },
        cream: {
          50: "#FFFBF5",
          100: "#FFF6E8",
          200: "#FFEDD0",
        },
        lilac: {
          50: "#F5F0FB",
          100: "#E8E0F4",
          200: "#D1C2E9",
          300: "#B89FDC",
          400: "#9B7BCB",
          500: "#7E5BB8",
          600: "#6845A0",
          700: "#523682",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-fraunces)", "Georgia", "serif"],
      },
      animation: {
        "fade-in": "fadeIn 0.3s ease-in-out",
        "slide-up": "slideUp 0.3s ease-out",
        "pulse-soft": "pulseSoft 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(10px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.7" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
