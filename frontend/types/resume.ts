export interface Personal {
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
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

export interface ResumeData {
  personal: Personal;
  summary: string;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  skills: Skills;
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
}

export type TemplateId = "minimal" | "modern" | "classic";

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
    description: "Pure black & white. Clean typography, maximum ATS compatibility.",
    tags: ["ATS-Friendly", "Clean", "Black & White"],
    accent: "#111111",
  },
  {
    id: "modern",
    name: "Modern",
    description: "Indigo accents with a bold contemporary layout.",
    tags: ["ATS-Friendly", "Colorful", "Professional"],
    accent: "#4f46e5",
  },
  {
    id: "classic",
    name: "Classic",
    description: "Traditional corporate style with elegant small-caps headings.",
    tags: ["ATS-Friendly", "Corporate", "Academic"],
    accent: "#1e293b",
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
];

export const TOTAL_STEPS = 7;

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
}

export const DEFAULT_SECTION_ORDER = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
] as const;

export type SectionKey = (typeof DEFAULT_SECTION_ORDER)[number];
