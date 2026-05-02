export interface Personal {
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  photo?: string; // base64 encoded profile photo (optional)
}

export interface CustomEntry {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  bullets: string[];
}

export interface CustomSection {
  id: string;
  label: string;
  entries: CustomEntry[];
}

export interface ExperienceEntry {
  id: string;
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
}

export interface EducationEntry {
  id: string;
  degree: string;
  institution: string;
  location: string;
  startDate: string;
  endDate: string;
  gpa: string;
  honors: string;
}

export interface Skills {
  languages: string[];
  frameworks: string[];
  tools: string[];
  databases: string[];
  cloud: string[];
  skillLevels?: Record<string, string>;
}

export interface ProjectEntry {
  id: string;
  name: string;
  description: string;
  tech: string[];
  link: string;
  bullets: string[];
}

export interface CertificationEntry {
  id: string;
  name: string;
  issuer: string;
  date: string;
  link: string;
}

export interface AchievementEntry {
  id: string;
  title: string;
  issuer: string;
  date: string;
  description: string;
}

export interface ResumeData {
  personal: Personal;
  summary: string;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  skills: Skills;
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
  achievements: AchievementEntry[];
  customSections: CustomSection[];
}

export type TemplateId =
  | "minimal" | "modern" | "classic"
  | "executive" | "academic" | "tech"
  | "bold" | "elegant" | "compact"
  | "swiss" | "sharp" | "stellar";

export interface Template {
  id: TemplateId;
  name: string;
  description: string;
  tags: string[];
  accent: string;
}

export const TEMPLATES: Template[] = [
  {
    id: "minimal",
    name: "Minimal",
    description: "Georgia serif, pure B&W hairline rules. Maximum ATS compatibility.",
    tags: ["ATS-Max", "B&W", "Serif"],
    accent: "#1a1a1a",
  },
  {
    id: "modern",
    name: "Modern",
    description: "Helvetica sans. Indigo accents, contemporary layout with accent bar.",
    tags: ["ATS-Friendly", "Colorful", "Sans"],
    accent: "#4f46e5",
  },
  {
    id: "classic",
    name: "Classic",
    description: "Palatino serif, centered header. Traditional corporate double-rule style.",
    tags: ["Corporate", "Serif", "Traditional"],
    accent: "#1e293b",
  },
  {
    id: "executive",
    name: "Executive",
    description: "Dark filled header band, white name. Premium boardroom-ready sans-serif.",
    tags: ["Premium", "Bold", "Sans"],
    accent: "#1a1a1a",
  },
  {
    id: "academic",
    name: "Academic",
    description: "Georgia serif. Oxford/Harvard CV style, centered double-border header.",
    tags: ["Academic", "CV", "Serif"],
    accent: "#1e3a5f",
  },
  {
    id: "tech",
    name: "Tech",
    description: "Sky blue accents. Code-inspired section markers. Developer-focused.",
    tags: ["Tech", "Sans", "Colorful"],
    accent: "#0ea5e9",
  },
  {
    id: "bold",
    name: "Bold",
    description: "Oversized 30px name, red left-bar section accents. Strong visual impact.",
    tags: ["Bold", "Impact", "Colorful"],
    accent: "#dc2626",
  },
  {
    id: "elegant",
    name: "Elegant",
    description: "Palatino italic name, gold-amber accents. Refined and premium spacing.",
    tags: ["Premium", "Serif", "Warm"],
    accent: "#92400e",
  },
  {
    id: "compact",
    name: "Compact",
    description: "Arial Narrow, ultra-dense layout. Fits maximum content on one page.",
    tags: ["Compact", "Dense", "Sans"],
    accent: "#374151",
  },
  {
    id: "swiss",
    name: "Swiss",
    description: "Helvetica grid. Numbered sections 01–06. International design style.",
    tags: ["Grid", "Numbered", "Sans"],
    accent: "#0f172a",
  },
  {
    id: "sharp",
    name: "Sharp",
    description: "Segoe UI sans. Dark navy underline headings. Clean minimal layout.",
    tags: ["Clean", "Navy", "Sans"],
    accent: "#0f172a",
  },
  {
    id: "stellar",
    name: "Stellar",
    description: "Georgia serif. Filled violet section header banners. Distinctive look.",
    tags: ["Bold", "Serif", "Colorful"],
    accent: "#6d28d9",
  },
];

export const STEPS = [
  { id: 1, label: "Personal"       },
  { id: 2, label: "Summary"        },
  { id: 3, label: "Experience"     },
  { id: 4, label: "Education"      },
  { id: 5, label: "Skills"         },
  { id: 6, label: "Projects"       },
  { id: 7, label: "Certifications" },
  { id: 8, label: "Achievements"   },
  { id: 9, label: "Custom"         },
];

export const TOTAL_STEPS = 9;

// Re-export TargetRole here so components can import from one place
export type { TargetRole } from "@/lib/ats/keywordDB";
export { ROLE_LABELS } from "@/lib/ats/keywordDB";

// ── Per-section styling ──────────────────────────────────────────────────────
export interface SectionStyle {
  scale?: number;        // CSS zoom multiplier: 0.85 | 0.90 | 1.0 | 1.1 | 1.2
  headingColor?: string; // hex — overrides template accent for section heading
  fontFamily?: "sans" | "serif" | "mono" | "condensed";
}

export interface ResumeStyles {
  global?: SectionStyle;
  summary?: SectionStyle;
  experience?: SectionStyle;
  education?: SectionStyle;
  skills?: SectionStyle;
  projects?: SectionStyle;
  certifications?: SectionStyle;
  achievements?: SectionStyle;
  // Global design controls
  accentColor?: string; // hex
  fontFamily?: string;
  lineSpacing?: number; // 1.2 | 1.5 | 1.8
}

export const DEFAULT_SECTION_ORDER = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "achievements",
] as const;

export type SectionKey = (typeof DEFAULT_SECTION_ORDER)[number];
