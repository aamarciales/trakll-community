import type { Config } from "tailwindcss";

// Tokens match "B1 _ Foco _ bento vertical" export — see docs/UI-GUIDELINES.md.
export default {
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    "!./src/features/finance/**",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Hanken Grotesk", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["Newsreader", "ui-serif", "Georgia", "serif"],
      },
      colors: {
        lg: {
          bg: "var(--lg-bg)",
          "bg-2": "var(--lg-bg-2)",
          inset: "var(--lg-inset)",
          card: "var(--lg-card)",
          ink: "var(--lg-ink)",
          "ink-2": "var(--lg-ink-2)",
          "ink-3": "var(--lg-ink-3)",
          line: "var(--lg-line)",
          rec: "var(--lg-rec)",
          "rec-soft": "var(--lg-rec-soft)",
          stop: "var(--lg-stop)",
        },
        tf: {
          amber: "var(--tf-amber)",
          "amber-soft": "var(--tf-amber-soft)",
          card: "var(--tf-card)",
        },
      },
      boxShadow: {
        "foco-sm": "var(--tf-shadow-sm)",
        "foco-md": "var(--tf-shadow-md)",
      },
      borderRadius: {
        nav: "var(--radius-nav)",
        btn: "var(--radius-btn)",
        stop: "var(--radius-stop)",
        card: "var(--radius-card)",
        pill: "var(--radius-pill)",
        client: "var(--radius-client)",
      },
      width: {
        sidebar: "var(--sidebar-width)",
      },
      fontSize: {
        "timer-hero": ["60px", { lineHeight: "1", fontWeight: "800" }],
      },
      keyframes: {
        "sheet-in": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "rec-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.4" },
        },
      },
      animation: {
        "sheet-in": "sheet-in 200ms ease-out",
        "rec-pulse": "rec-pulse 1.5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
