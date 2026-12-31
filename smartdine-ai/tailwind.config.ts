import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Foodgo 100% Signature Palette
        "foodgo-red": "#EF2A39",
        "foodgo-red-dark": "#D61F2D",
        "foodgo-pink": "#FF939B",
        "foodgo-tint": "#FFF1F2",
        "foodgo-dark": "#3C2F2F",
        "foodgo-muted": "#6A6A6A",
        "foodgo-surface": "#F3F4F6",
        "foodgo-star": "#FF9633",
        "foodgo-mild": "#1CC019",

        // Harmonized semantic tokens across Customer + Admin
        "warm-cream": "#FFFFFF",
        "ops-canvas": "#F8F8FA",
        "pure-white": "#FFFFFF",
        "subtle-border": "#EAEAEA",
        terracotta: "#EF2A39",
        "terracotta-hover": "#D61F2D",
        "terracotta-tint": "#FFF1F2",
        "warm-espresso": "#3C2F2F",
        "muted-text": "#6A6A6A",
        "ai-violet": "#EF2A39",
        "ai-tint": "#FFF1F2",
        "ai-border": "#FECDD3",
        "allergen-red": "#DC2626",
        "allergen-red-text": "#B91C1C",
        "allergen-tint": "#FEF2F2",
        "allergen-border": "#FECACA",
        "safe-green": "#15803D",
        "safe-tint": "#F0FDF4",
        "safe-border": "#BBF7D0",
        "amber-prep": "#FF9633",
        "amber-text": "#B45309",
        "amber-tint": "#FFFBEB",
        "amber-border": "#FDE68A",
      },
      fontFamily: {
        brand: ["var(--font-lobster)", "cursive"],
        headline: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        body: ["var(--font-jakarta)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 4px 16px rgba(0, 0, 0, 0.06)",
        "foodgo-card": "0 6px 20px rgba(0, 0, 0, 0.065)",
        "foodgo-input": "0 4px 14px rgba(0, 0, 0, 0.06)",
        "foodgo-red": "0 5px 14px rgba(239, 42, 57, 0.24)",
        "foodgo-dark": "0 6px 16px rgba(60, 47, 47, 0.22)",
        floating: "0 14px 36px rgba(0, 0, 0, 0.14)",
      },
    },
  },
  plugins: [],
};

export default config;
