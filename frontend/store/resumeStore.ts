import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  ResumeData,
  TemplateId,
  Personal,
  ExperienceEntry,
  EducationEntry,
  Skills,
  ProjectEntry,
  CertificationEntry,
  AchievementEntry,
  CustomSection,
  TOTAL_STEPS,
  SectionStyle,
  ResumeStyles,
  DEFAULT_SECTION_ORDER,
} from "@/types/resume";
import type { TargetRole } from "@/lib/ats/keywordDB";

// BUG-05: Prepend timestamp to make collisions negligible under rapid operations
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export const defaultPersonal: Personal = {
  name: "", email: "", phone: "",
  location: "", linkedin: "", github: "", portfolio: "",
};

export const defaultSkills: Skills = {
  languages: [], frameworks: [], tools: [], databases: [], cloud: [],
};

export const defaultResume: ResumeData = {
  personal: defaultPersonal,
  summary: "",
  experience: [],
  education: [],
  skills: defaultSkills,
  projects: [],
  certifications: [],
  achievements: [],
  customSections: [],
};

interface ResumeStore {
  resume: ResumeData;
  template: TemplateId;
  currentStep: number;
  isGenerating: boolean;
  error: string | null;
  sessionRestored: boolean;
  templateSelected: boolean;
  targetRole: TargetRole;
  sectionOrder: string[];
  styles: ResumeStyles;

  // Navigation
  setStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;

  // Personal
  setPersonal: (personal: Partial<Personal>) => void;

  // Summary
  setSummary: (summary: string) => void;

  // Experience
  addExperience: () => void;
  updateExperience: (id: string, data: Partial<ExperienceEntry>) => void;
  removeExperience: (id: string) => void;
  duplicateExperience: (id: string) => void;
  addExperienceBullet: (id: string) => void;
  updateExperienceBullet: (id: string, index: number, value: string) => void;
  removeExperienceBullet: (id: string, index: number) => void;
  moveExperienceBullet: (id: string, from: number, to: number) => void;
  clearExperience: () => void;

  // Education
  addEducation: () => void;
  updateEducation: (id: string, data: Partial<EducationEntry>) => void;
  removeEducation: (id: string) => void;
  duplicateEducation: (id: string) => void;
  clearEducation: () => void;

  // Skills
  setSkillCategory: (category: keyof Skills, values: string[]) => void;
  clearSkills: () => void;
  setSkillLevel: (skill: string, level: string) => void;

  // Projects
  addProject: () => void;
  updateProject: (id: string, data: Partial<ProjectEntry>) => void;
  removeProject: (id: string) => void;
  duplicateProject: (id: string) => void;
  addProjectBullet: (id: string) => void;
  updateProjectBullet: (id: string, index: number, value: string) => void;
  removeProjectBullet: (id: string, index: number) => void;
  moveProjectBullet: (id: string, from: number, to: number) => void;
  clearProjects: () => void;

  // Certifications
  addCertification: () => void;
  updateCertification: (id: string, data: Partial<CertificationEntry>) => void;
  removeCertification: (id: string) => void;
  duplicateCertification: (id: string) => void;
  clearCertifications: () => void;

  // Achievements
  addAchievement: () => void;
  updateAchievement: (id: string, data: Partial<AchievementEntry>) => void;
  removeAchievement: (id: string) => void;
  duplicateAchievement: (id: string) => void;
  clearAchievements: () => void;

  // Custom sections
  setCustomSections: (sections: CustomSection[]) => void;
  addCustomSection: () => void;
  updateCustomSection: (id: string, data: Partial<CustomSection>) => void;
  removeCustomSection: (id: string) => void;

  // Photo
  setPhoto: (photo: string) => void;

  // Template & UI
  setTemplate: (template: TemplateId) => void;
  setTemplateSelected: (val: boolean) => void;
  setTargetRole: (role: TargetRole) => void;
  setGenerating: (val: boolean) => void;
  setError: (err: string | null) => void;
  dismissSessionRestore: () => void;

  // Section order, styles & custom labels
  setSectionOrder: (order: string[]) => void;
  setSectionStyle: (section: string, style: Partial<SectionStyle>) => void;
  resetStyles: () => void;
  resetSectionOrder: () => void;
  sectionLabels: Record<string, string>;
  setSectionLabel: (key: string, label: string) => void;

  // Section spacing overrides
  sectionSpacing: Record<string, number>;
  setSectionSpacing: (key: string, delta: number) => void;

  // Photo position & size (canvas overlay)
  photoPosition: { x: number; y: number } | null;
  photoSize: number;
  setPhotoPosition: (pos: { x: number; y: number } | null) => void;
  setPhotoSize: (size: number) => void;

  // Direct resume set (for undo/redo)
  setResume: (resume: ResumeData) => void;

  // Upload autofill
  loadFromParsed: (data: Partial<ResumeData>) => void;

  // Full reset
  resetAll: () => void;
}

export const useResumeStore = create<ResumeStore>()(
  persist(
    (set) => ({
      resume: defaultResume,
      template: "modern",
      currentStep: 1,
      isGenerating: false,
      error: null,
      sessionRestored: false,
      templateSelected: false,
      targetRole: "software-engineer" as TargetRole,
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      styles: { global: { scale: 1.09 } },
      sectionLabels: {},
      sectionSpacing: {},
      photoPosition: null,
      photoSize: 70,

      setStep: (step) => set({ currentStep: step }),
      nextStep: () => set((s) => ({ currentStep: Math.min(s.currentStep + 1, TOTAL_STEPS) })),
      prevStep: () => set((s) => ({ currentStep: Math.max(s.currentStep - 1, 1) })),

      setPersonal: (personal) =>
        set((s) => ({ resume: { ...s.resume, personal: { ...s.resume.personal, ...personal } } })),

      setSummary: (summary) =>
        set((s) => ({ resume: { ...s.resume, summary } })),

      // ── Experience ──
      addExperience: () =>
        set((s) => ({
          resume: {
            ...s.resume,
            experience: [
              ...s.resume.experience,
              { id: uid(), title: "", company: "", location: "", startDate: "", endDate: "", current: false, bullets: [""] },
            ],
          },
        })),

      updateExperience: (id, data) =>
        set((s) => ({
          resume: {
            ...s.resume,
            experience: s.resume.experience.map((e) => (e.id === id ? { ...e, ...data } : e)),
          },
        })),

      removeExperience: (id) =>
        set((s) => ({
          resume: { ...s.resume, experience: s.resume.experience.filter((e) => e.id !== id) },
        })),

      duplicateExperience: (id) =>
        set((s) => {
          const idx = s.resume.experience.findIndex((e) => e.id === id);
          if (idx < 0) return s;
          const copy = { ...s.resume.experience[idx], id: uid() };
          const next = [...s.resume.experience];
          next.splice(idx + 1, 0, copy);
          return { resume: { ...s.resume, experience: next } };
        }),

      clearExperience: () =>
        set((s) => ({ resume: { ...s.resume, experience: [] } })),

      addExperienceBullet: (id) =>
        set((s) => ({
          resume: {
            ...s.resume,
            experience: s.resume.experience.map((e) =>
              e.id === id ? { ...e, bullets: [...e.bullets, ""] } : e
            ),
          },
        })),

      updateExperienceBullet: (id, index, value) =>
        set((s) => ({
          resume: {
            ...s.resume,
            experience: s.resume.experience.map((e) => {
              if (e.id !== id) return e;
              const bullets = [...e.bullets];
              bullets[index] = value;
              return { ...e, bullets };
            }),
          },
        })),

      removeExperienceBullet: (id, index) =>
        set((s) => ({
          resume: {
            ...s.resume,
            experience: s.resume.experience.map((e) => {
              if (e.id !== id) return e;
              return { ...e, bullets: e.bullets.filter((_, i) => i !== index) };
            }),
          },
        })),

      moveExperienceBullet: (id, from, to) =>
        set((s) => ({
          resume: {
            ...s.resume,
            experience: s.resume.experience.map((e) => {
              if (e.id !== id) return e;
              const bullets = [...e.bullets];
              const [item] = bullets.splice(from, 1);
              bullets.splice(to, 0, item);
              return { ...e, bullets };
            }),
          },
        })),

      // ── Education ──
      addEducation: () =>
        set((s) => ({
          resume: {
            ...s.resume,
            education: [
              ...s.resume.education,
              { id: uid(), degree: "", institution: "", location: "", startDate: "", endDate: "", gpa: "", honors: "" },
            ],
          },
        })),

      updateEducation: (id, data) =>
        set((s) => ({
          resume: {
            ...s.resume,
            education: s.resume.education.map((e) => (e.id === id ? { ...e, ...data } : e)),
          },
        })),

      removeEducation: (id) =>
        set((s) => ({
          resume: { ...s.resume, education: s.resume.education.filter((e) => e.id !== id) },
        })),

      duplicateEducation: (id) =>
        set((s) => {
          const idx = s.resume.education.findIndex((e) => e.id === id);
          if (idx < 0) return s;
          const copy = { ...s.resume.education[idx], id: uid() };
          const next = [...s.resume.education];
          next.splice(idx + 1, 0, copy);
          return { resume: { ...s.resume, education: next } };
        }),

      clearEducation: () =>
        set((s) => ({ resume: { ...s.resume, education: [] } })),

      // ── Skills ──
      setSkillCategory: (category, values) =>
        set((s) => ({
          resume: { ...s.resume, skills: { ...s.resume.skills, [category]: values } },
        })),

      clearSkills: () =>
        set((s) => ({ resume: { ...s.resume, skills: { ...defaultSkills, skillLevels: {} } } })),

      setSkillLevel: (skill, level) =>
        set((s) => ({
          resume: {
            ...s.resume,
            skills: {
              ...s.resume.skills,
              skillLevels: { ...s.resume.skills.skillLevels, [skill]: level },
            },
          },
        })),

      // ── Projects ──
      addProject: () =>
        set((s) => ({
          resume: {
            ...s.resume,
            projects: [
              ...s.resume.projects,
              { id: uid(), name: "", description: "", tech: [], link: "", bullets: [""] },
            ],
          },
        })),

      updateProject: (id, data) =>
        set((s) => ({
          resume: {
            ...s.resume,
            projects: s.resume.projects.map((p) => (p.id === id ? { ...p, ...data } : p)),
          },
        })),

      removeProject: (id) =>
        set((s) => ({
          resume: { ...s.resume, projects: s.resume.projects.filter((p) => p.id !== id) },
        })),

      duplicateProject: (id) =>
        set((s) => {
          const idx = s.resume.projects.findIndex((p) => p.id === id);
          if (idx < 0) return s;
          const copy = { ...s.resume.projects[idx], id: uid() };
          const next = [...s.resume.projects];
          next.splice(idx + 1, 0, copy);
          return { resume: { ...s.resume, projects: next } };
        }),

      clearProjects: () =>
        set((s) => ({ resume: { ...s.resume, projects: [] } })),

      addProjectBullet: (id) =>
        set((s) => ({
          resume: {
            ...s.resume,
            projects: s.resume.projects.map((p) =>
              p.id === id ? { ...p, bullets: [...p.bullets, ""] } : p
            ),
          },
        })),

      updateProjectBullet: (id, index, value) =>
        set((s) => ({
          resume: {
            ...s.resume,
            projects: s.resume.projects.map((p) => {
              if (p.id !== id) return p;
              const bullets = [...p.bullets];
              bullets[index] = value;
              return { ...p, bullets };
            }),
          },
        })),

      removeProjectBullet: (id, index) =>
        set((s) => ({
          resume: {
            ...s.resume,
            projects: s.resume.projects.map((p) => {
              if (p.id !== id) return p;
              return { ...p, bullets: p.bullets.filter((_, i) => i !== index) };
            }),
          },
        })),

      moveProjectBullet: (id, from, to) =>
        set((s) => ({
          resume: {
            ...s.resume,
            projects: s.resume.projects.map((p) => {
              if (p.id !== id) return p;
              const bullets = [...p.bullets];
              const [item] = bullets.splice(from, 1);
              bullets.splice(to, 0, item);
              return { ...p, bullets };
            }),
          },
        })),

      // ── Certifications ──
      addCertification: () =>
        set((s) => ({
          resume: {
            ...s.resume,
            certifications: [
              ...s.resume.certifications,
              { id: uid(), name: "", issuer: "", date: "", link: "" },
            ],
          },
        })),

      updateCertification: (id, data) =>
        set((s) => ({
          resume: {
            ...s.resume,
            certifications: s.resume.certifications.map((c) => (c.id === id ? { ...c, ...data } : c)),
          },
        })),

      removeCertification: (id) =>
        set((s) => ({
          resume: {
            ...s.resume,
            certifications: s.resume.certifications.filter((c) => c.id !== id),
          },
        })),

      duplicateCertification: (id) =>
        set((s) => {
          const idx = s.resume.certifications.findIndex((c) => c.id === id);
          if (idx < 0) return s;
          const copy = { ...s.resume.certifications[idx], id: uid() };
          const next = [...s.resume.certifications];
          next.splice(idx + 1, 0, copy);
          return { resume: { ...s.resume, certifications: next } };
        }),

      clearCertifications: () =>
        set((s) => ({ resume: { ...s.resume, certifications: [] } })),

      // ── Achievements ──
      addAchievement: () =>
        set((s) => ({
          resume: {
            ...s.resume,
            achievements: [
              ...s.resume.achievements,
              { id: uid(), title: "", issuer: "", date: "", description: "" },
            ],
          },
        })),

      updateAchievement: (id, data) =>
        set((s) => ({
          resume: {
            ...s.resume,
            achievements: s.resume.achievements.map((a) => (a.id === id ? { ...a, ...data } : a)),
          },
        })),

      removeAchievement: (id) =>
        set((s) => ({
          resume: { ...s.resume, achievements: s.resume.achievements.filter((a) => a.id !== id) },
        })),

      duplicateAchievement: (id) =>
        set((s) => {
          const idx = s.resume.achievements.findIndex((a) => a.id === id);
          if (idx < 0) return s;
          const copy = { ...s.resume.achievements[idx], id: uid() };
          const next = [...s.resume.achievements];
          next.splice(idx + 1, 0, copy);
          return { resume: { ...s.resume, achievements: next } };
        }),

      clearAchievements: () =>
        set((s) => ({ resume: { ...s.resume, achievements: [] } })),

      // ── Custom Sections ──
      setCustomSections: (sections) =>
        set((s) => ({ resume: { ...s.resume, customSections: sections } })),

      addCustomSection: () =>
        set((s) => ({
          resume: {
            ...s.resume,
            customSections: [
              ...(s.resume.customSections ?? []),
              { id: uid(), label: "", entries: [{ id: uid(), title: "", subtitle: "", date: "", bullets: [""] }] },
            ],
          },
        })),

      updateCustomSection: (id, data) =>
        set((s) => ({
          resume: {
            ...s.resume,
            customSections: (s.resume.customSections ?? []).map((cs) =>
              cs.id === id ? { ...cs, ...data } : cs
            ),
          },
        })),

      removeCustomSection: (id) =>
        set((s) => ({
          resume: {
            ...s.resume,
            customSections: (s.resume.customSections ?? []).filter((cs) => cs.id !== id),
          },
        })),

      // ── Photo & anonymous mode ──
      setPhoto: (photo) =>
        set((s) => ({ resume: { ...s.resume, personal: { ...s.resume.personal, photo } } })),

      // ── Template & UI ──
      setTemplate: (template) => set({ template }),
      setTemplateSelected: (val) => set({ templateSelected: val }),
      setTargetRole: (role) => set({ targetRole: role }),
      setGenerating: (val) => set({ isGenerating: val }),
      setError: (err) => set({ error: err }),
      dismissSessionRestore: () => set({ sessionRestored: false }),

      // ── Section order & styles ──
      setSectionOrder: (order) => set({ sectionOrder: order }),
      setSectionLabel: (key, label) =>
        set((s) => ({ sectionLabels: { ...s.sectionLabels, [key]: label } })),

      setSectionSpacing: (key, delta) =>
        set((s) => ({
          sectionSpacing: {
            ...s.sectionSpacing,
            [key]: Math.max(0, Math.min(48, (s.sectionSpacing[key] ?? 0) + delta)),
          },
        })),

      setPhotoPosition: (pos) => set({ photoPosition: pos }),
      setPhotoSize: (size) => set({ photoSize: size }),

      setSectionStyle: (section, style) =>
        set((s) => {
          const existing = s.styles[section as keyof ResumeStyles];
          const prev = (typeof existing === "object" && existing !== null && !Array.isArray(existing))
            ? (existing as SectionStyle)
            : {};
          return {
            styles: {
              ...s.styles,
              [section]: { ...prev, ...style },
            },
          };
        }),

      resetStyles: () => set({ styles: {} }),
      resetSectionOrder: () => set({ sectionOrder: [...DEFAULT_SECTION_ORDER] }),

      // ── Direct resume set (undo/redo) ──
      setResume: (resume) => set({ resume }),

      // ── Load from parsed upload ──
      loadFromParsed: (data) =>
        set((s) => ({
          currentStep: 1,
          resume: {
            ...s.resume,
            personal:       { ...defaultPersonal,   ...(data.personal  ?? {}) },
            summary:         data.summary  ?? "",
            experience: (data.experience ?? []).map((e) => ({
              id:        uid(),
              title:     e.title     ?? "",
              company:   e.company   ?? "",
              location:  e.location  ?? "",
              startDate: e.startDate ?? "",
              endDate:   e.endDate   ?? "",
              current:   e.current   ?? false,
              bullets:   Array.isArray(e.bullets) && e.bullets.length > 0 ? e.bullets : [""],
            })),
            education: (data.education ?? []).map((e) => ({
              id:          uid(),
              degree:      e.degree      ?? "",
              institution: e.institution ?? "",
              location:    e.location    ?? "",
              startDate:   e.startDate   ?? "",
              endDate:     e.endDate     ?? "",
              gpa:         e.gpa         ?? "",
              honors:      e.honors      ?? "",
            })),
            skills: { ...defaultSkills, ...(data.skills ?? {}) },
            projects: (data.projects ?? []).map((p) => ({
              id:          uid(),
              name:        p.name        ?? "",
              description: p.description ?? "",
              tech:        Array.isArray(p.tech) ? p.tech : [],
              link:        p.link        ?? "",
              bullets:     Array.isArray(p.bullets) && p.bullets.length > 0 ? p.bullets : [""],
            })),
            certifications: (data.certifications ?? []).map((c) => ({
              id:     uid(),
              name:   c.name   ?? "",
              issuer: c.issuer ?? "",
              date:   c.date   ?? "",
              link:   c.link   ?? "",
            })),
            achievements: (data.achievements ?? []).map((a) => ({
              id:          uid(),
              title:       a.title       ?? "",
              issuer:      a.issuer      ?? "",
              date:        a.date        ?? "",
              description: a.description ?? "",
            })),
            customSections: (data.customSections ?? []).map((cs) => ({ ...cs, id: uid() })),
          },
        })),

      // ── Full reset ──
      resetAll: () =>
        set({
          resume: defaultResume,
          template: "modern",
          currentStep: 1,
          isGenerating: false,
          error: null,
          sessionRestored: false,
          templateSelected: false,
          targetRole: "software-engineer" as TargetRole,
          sectionOrder: [...DEFAULT_SECTION_ORDER],
          styles: { global: { scale: 1.09 } },
          sectionLabels: {},
          sectionSpacing: {},
          photoPosition: null,
          photoSize: 70,
        }),
    }),
    {
      name: "resumeforge-v2",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({
        resume:           state.resume,
        template:         state.template,
        templateSelected: state.templateSelected,
        targetRole:       state.targetRole,
        currentStep:      state.currentStep,
        sectionOrder:     state.sectionOrder,
        styles:           state.styles,
        sectionLabels:    state.sectionLabels,
        sectionSpacing:   state.sectionSpacing,
        photoPosition:    state.photoPosition,
        photoSize:        state.photoSize,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const hasData = !!(state.resume?.personal?.name || (state.resume?.experience?.length ?? 0) > 0);
          state.sessionRestored = hasData;
          if (!state.sectionOrder || state.sectionOrder.length === 0) {
            state.sectionOrder = [...DEFAULT_SECTION_ORDER];
          }
          // Backfill achievements for existing users who don't have the field yet
          if (!state.resume.achievements) {
            state.resume.achievements = [];
          }
          // Backfill sectionOrder with achievements if missing
          if (!state.sectionOrder.includes("achievements")) {
            state.sectionOrder = [...state.sectionOrder, "achievements"];
          }
          // Backfill default L scale if styles is completely empty
          if (!state.styles || Object.keys(state.styles).length === 0) {
            state.styles = { global: { scale: 1.09 } };
          }
          // Backfill customSections for existing users
          if (!state.resume.customSections) {
            state.resume.customSections = [];
          }
          // Backfill sectionLabels for existing users
          if (!state.sectionLabels) {
            state.sectionLabels = {};
          }
          // Backfill sectionSpacing for existing users
          if (!state.sectionSpacing) {
            state.sectionSpacing = {};
          }
          // Backfill photo layout for existing users
          if (state.photoSize == null || isNaN(state.photoSize)) {
            state.photoSize = 70;
          }
          if (state.photoPosition !== null && typeof state.photoPosition !== "object") {
            state.photoPosition = null;
          }
          // BUG-08: Defensively coerce skill category arrays to prevent crashes
          // when localStorage has null/undefined values from older schema versions.
          if (state.resume?.skills) {
            const s = state.resume.skills;
            if (!Array.isArray(s.languages))  s.languages  = [];
            if (!Array.isArray(s.frameworks)) s.frameworks = [];
            if (!Array.isArray(s.tools))      s.tools      = [];
            if (!Array.isArray(s.databases))  s.databases  = [];
            if (!Array.isArray(s.cloud))      s.cloud      = [];
          } else if (state.resume) {
            state.resume.skills = { languages: [], frameworks: [], tools: [], databases: [], cloud: [] };
          }
        }
      },
    }
  )
);
