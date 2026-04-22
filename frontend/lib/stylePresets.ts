export type SpacingDensity = "compact" | "normal" | "relaxed";

export interface StylePreset {
  id: string;
  name: string;
  accentColor: string;
  density: SpacingDensity;
  fontFamily: string;
  description: string;
}

export const ACCENT_COLORS = [
  { name: "Indigo", value: "#4F46E5" },
  { name: "Blue", value: "#2563EB" },
  { name: "Slate", value: "#475569" },
  { name: "Teal", value: "#0D9488" },
  { name: "Emerald", value: "#059669" },
  { name: "Rose", value: "#E11D48" },
  { name: "Amber", value: "#D97706" },
  { name: "Purple", value: "#7C3AED" },
  { name: "Charcoal", value: "#1F2937" },
  { name: "Navy", value: "#1E3A5F" },
];

export const FONT_OPTIONS = [
  { label: "Inter (Modern)", value: "Inter" },
  { label: "Merriweather (Classic)", value: "Merriweather" },
  { label: "Roboto (Clean)", value: "Roboto" },
  { label: "Lato (Friendly)", value: "Lato" },
  { label: "Playfair Display (Elegant)", value: "Playfair Display" },
  { label: "Source Sans Pro (Professional)", value: "Source Sans Pro" },
];

export const DENSITY_OPTIONS: {
  label: string;
  value: SpacingDensity;
  description: string;
}[] = [
  { label: "Compact", value: "compact", description: "Fit more content, tighter spacing" },
  { label: "Normal", value: "normal", description: "Balanced whitespace" },
  { label: "Relaxed", value: "relaxed", description: "More breathing room, elegant" },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "classic-blue",
    name: "Classic Blue",
    accentColor: "#2563EB",
    density: "normal",
    fontFamily: "Inter",
    description: "Professional and clean",
  },
  {
    id: "executive-slate",
    name: "Executive",
    accentColor: "#475569",
    density: "compact",
    fontFamily: "Merriweather",
    description: "Senior-level gravitas",
  },
  {
    id: "modern-indigo",
    name: "Modern Indigo",
    accentColor: "#4F46E5",
    density: "normal",
    fontFamily: "Inter",
    description: "Tech-forward and modern",
  },
  {
    id: "emerald-fresh",
    name: "Emerald Fresh",
    accentColor: "#059669",
    density: "relaxed",
    fontFamily: "Lato",
    description: "Creative and approachable",
  },
  {
    id: "elegant-purple",
    name: "Elegant",
    accentColor: "#7C3AED",
    density: "relaxed",
    fontFamily: "Playfair Display",
    description: "Distinctive and memorable",
  },
  {
    id: "minimal-charcoal",
    name: "Minimal",
    accentColor: "#1F2937",
    density: "compact",
    fontFamily: "Roboto",
    description: "Stark and minimalist",
  },
];
