/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'DM Sans'", "system-ui", "sans-serif"],
        serif: ["'Lora'", "Georgia", "serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      colors: {
        ink: {
          50: "#F7F6F3",
          100: "#EEECE6",
          200: "#DDD9CF",
          300: "#C2BBA9",
          400: "#A39680",
          500: "#7D6E58",
          600: "#5E5240",
          700: "#3F3729",
          800: "#2A2319",
          900: "#18140E",
        },
        amber: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#F59E0B",
          600: "#D97706",
          700: "#B45309",
        },
        sage: {
          50: "#F0F4F1",
          100: "#DCE8DE",
          200: "#B8D1BB",
          300: "#8FB794",
          400: "#629A69",
          500: "#3E7844",
          600: "#2D5A32",
          700: "#1E3C22",
        },
      },
      boxShadow: {
        "paper": "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
        "paper-md": "0 2px 8px rgba(0,0,0,0.08), 0 8px 32px rgba(0,0,0,0.06)",
        "paper-lg": "0 4px 16px rgba(0,0,0,0.10), 0 16px 48px rgba(0,0,0,0.08)",
      },
    },
  },
  plugins: [],
};
