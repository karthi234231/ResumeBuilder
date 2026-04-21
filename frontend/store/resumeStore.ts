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
  TOTAL_STEPS,
} from "@/types/resume";
import type { TargetRole } from "@/lib/ats/keywordDB";

const uid = () => Math.random().toString(36).slice(2, 9);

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
  addExperienceBullet: (id: string) => void;
  updateExperienceBullet: (id: string, index: number, value: string) => void;
  removeExperienceBullet: (id: string, index: number) => void;
  clearExperience: () => void;

  // Education
  addEducation: () => void;
  updateEducation: (id: string, data: Partial<EducationEntry>) => void;
  removeEducation: (id: string) => void;
  clearEducation: () => void;

  // Skills
  setSkillCategory: (category: keyof Skills, values: string[]) => void;
  clearSkills: () => void;

  // Projects
  addProject: () => void;
  updateProject: (id: string, data: Partial<ProjectEntry>) => void;
  removeProject: (id: string) => void;
  addProjectBullet: (id: string) => void;
  updateProjectBullet: (id: string, index: number, value: string) => void;
  removeProjectBullet: (id: string, index: number) => void;
  clearProjects: () => void;

  // Certifications
  addCertification: () => void;
  updateCertification: (id: string, data: Partial<CertificationEntry>) => void;
  removeCertification: (id: string) => void;
  clearCertifications: () => void;

  // Template & UI
  setTemplate: (template: TemplateId) => void;
  setTemplateSelected: (val: boolean) => void;
  setTargetRole: (role: TargetRole) => void;
  setGenerating: (val: boolean) => void;
  setError: (err: string | null) => void;
  dismissSessionRestore: () => void;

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

      clearEducation: () =>
        set((s) => ({ resume: { ...s.resume, education: [] } })),

      // ── Skills ──
      setSkillCategory: (category, values) =>
        set((s) => ({
          resume: { ...s.resume, skills: { ...s.resume.skills, [category]: values } },
        })),

      clearSkills: () =>
        set((s) => ({ resume: { ...s.resume, skills: defaultSkills } })),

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

      clearCertifications: () =>
        set((s) => ({ resume: { ...s.resume, certifications: [] } })),

      // ── Template & UI ──
      setTemplate: (template) => set({ template }),
      setTemplateSelected: (val) => set({ templateSelected: val }),
      setTargetRole: (role) => set({ targetRole: role }),
      setGenerating: (val) => set({ isGenerating: val }),
      setError: (err) => set({ error: err }),
      dismissSessionRestore: () => set({ sessionRestored: false }),

      // ── Load from parsed upload ──
      loadFromParsed: (data) =>
        set((s) => ({
          currentStep: 1,
          resume: {
            ...s.resume,
            personal:       { ...defaultPersonal,   ...(data.personal  ?? {}) },
            summary:         data.summary  ?? "",
            experience:     (data.experience ?? []).map((e) => ({ ...e, id: uid() })),
            education:      (data.education  ?? []).map((e) => ({ ...e, id: uid() })),
            skills:          { ...defaultSkills, ...(data.skills ?? {}) },
            projects:       (data.projects  ?? []).map((p) => ({ ...p, id: uid() })),
            certifications: (data.certifications ?? []).map((c) => ({ ...c, id: uid() })),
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
          templateSelected: false,
          targetRole: "software-engineer" as TargetRole,
        }),
    }),
    {
      name: "resumeforge-v2",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      // Only persist resume data and template — not UI state
      partialize: (state) => ({
        resume:           state.resume,
        template:         state.template,
        templateSelected: state.templateSelected,
        targetRole:       state.targetRole,
        currentStep:      state.currentStep,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const hasData = !!(state.resume?.personal?.name || (state.resume?.experience?.length ?? 0) > 0);
          state.sessionRestored = hasData;
        }
      },
    }
  )
);
