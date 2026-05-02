import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // ── Keep existing palette extensions ────────────────────────────────
      colors: {
        indigo: {
          50:  "#eef2ff",
          100: "#e0e7ff",
          200: "#c7d2fe",
          500: "#6366f1",
          600: "#4f46e5",
          700: "#4338ca",
          800: "#3730a3",
        },
        emerald: {
          50:  "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
        },
        // ── Spec semantic tokens — CSS variable backed, auto dark/light ───
        // Usage: text-ink, bg-canvas, border-signal, bg-surface, etc.
        ink:       "var(--ink)",
        canvas:    "var(--canvas)",
        signal:    "var(--signal)",
        success:   "var(--success)",
        caution:   "var(--caution)",
        error:     "var(--error)",
        surface:   "var(--surface)",
        "nav-rail":  "var(--nav-rail)",
        "panel-bg":  "var(--panel-bg)",
        "input-bg":  "var(--input-bg)",
        "status-bg": "var(--status-bar)",
      },
      // ── Spec shadows ─────────────────────────────────────────────────────
      boxShadow: {
        // Keep existing (used by Tailwind @apply in components)
        sm:      "0 1px 3px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.04)",
        DEFAULT: "0 2px 8px -1px rgb(0 0 0 / 0.08), 0 1px 3px -1px rgb(0 0 0 / 0.04)",
        md:      "0 4px 16px -2px rgb(0 0 0 / 0.10), 0 2px 6px -2px rgb(0 0 0 / 0.05)",
        lg:      "0 8px 24px -4px rgb(0 0 0 / 0.12), 0 4px 8px -4px rgb(0 0 0 / 0.06)",
        // Spec elevation levels — shadow-e1, shadow-e2, shadow-e3, shadow-e4
        "e1": "var(--shadow-1)",
        "e2": "var(--shadow-2)",
        "e3": "var(--shadow-3)",
        "e4": "var(--shadow-4)",
        // Spec glow variants — shadow-glow-signal, shadow-glow-success, shadow-glow-error
        "glow-signal":  "var(--glow-signal)",
        "glow-success": "var(--glow-success)",
        "glow-error":   "var(--glow-error)",
      },
      // ── Spec border radius ───────────────────────────────────────────────
      borderRadius: {
        // Keep existing (used by rounded-xl, rounded-2xl in @apply)
        xl:    "0.75rem",
        "2xl": "1rem",
        // Spec exact values — rounded-spec-sm … rounded-spec-full
        "spec-sm":   "4px",
        "spec-md":   "8px",
        "spec-lg":   "12px",
        "spec-xl":   "16px",
        "spec-2xl":  "24px",
        "spec-full": "9999px",
      },
      // ── Spec z-index ─────────────────────────────────────────────────────
      // Usage: z-base, z-raised, z-overlay, z-panel, z-modal, z-toast, z-tooltip
      zIndex: {
        base:    "0",
        raised:  "10",
        overlay: "100",
        panel:   "200",
        modal:   "300",
        toast:   "400",
        tooltip: "500",
      },
      // ── Spec animation durations ─────────────────────────────────────────
      // Usage: duration-instant, duration-rapid, duration-quick, duration-smooth, duration-deliberate
      transitionDuration: {
        instant:    "0",
        rapid:      "100",
        quick:      "200",
        smooth:     "300",
        deliberate: "500",
      },
      // ── Spec animation easings ───────────────────────────────────────────
      // Usage: ease-spring, ease-standard, ease-entry, ease-exit
      transitionTimingFunction: {
        spring:   "cubic-bezier(0.34, 1.56, 0.64, 1)",
        standard: "cubic-bezier(0.4, 0, 0.2, 1)",
        entry:    "cubic-bezier(0, 0, 0.2, 1)",
        exit:     "cubic-bezier(0.4, 0, 1, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
