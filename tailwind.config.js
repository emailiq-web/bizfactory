/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "rgb(var(--foreground-rgb) / <alpha-value>)",
        sidebar: "var(--sidebar-bg)",
        surface: "rgba(255,255,255,0.02)",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        success: "#10b981",
        warning: "#f59e0b",
        info: "#0ea5e9",
      },
      fontFamily: {
        grotesk: ["Space Grotesk", "sans-serif"],
        body: ["Inter", "sans-serif"],
        geist: ["Geist", "sans-serif"],
      },
        boxShadow: {
          glow: "0 0 20px rgba(192,132,252,0.2), 0 0 40px rgba(168,85,247,0.1)",
          "glow-lg": "0 0 30px rgba(192,132,252,0.3), 0 0 60px rgba(168,85,247,0.15)",
          card: "0 10px 40px rgba(0,0,0,0.45)",
        },
      fontSize: {
        display: ["3.75rem", { lineHeight: "1.05" }],
        h1: ["2.5rem", { lineHeight: "1.15" }],
        h2: ["2rem", { lineHeight: "1.2" }],
        h3: ["1.5rem", { lineHeight: "1.25" }],
        h4: ["1.25rem", { lineHeight: "1.3" }],
        body: ["1rem", { lineHeight: "1.6" }],
        small: ["0.875rem", { lineHeight: "1.5" }],
      },
    },
  },
  plugins: [],
};
