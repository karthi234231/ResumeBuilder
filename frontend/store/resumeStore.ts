import { create } from "zustand";
import {
  ResumeData,
  TemplateId,
  Personal,
  ExperienceEntry,
  EducationEntry,
  Skills,
  ProjectEntry,
  CertificationEntry,
} from "@/types/resume";

const defaultPersonal: Personal = {
  name: "", email: "", phone: "",
  location: "", linkedin: "", github: "", portfolio: "",
};

const defaultSkills: Skills = {
  languages: [], frameworks: [], tools: [], databases: [], cloud: [],
};

const defaultResume: ResumeData = {
  personal: defaultPersonal,
  summary: "",
  experience: [],
  education: [],
  skills: defaultSkills,
  projects: [],
  certifications: [],
};

interface ResumeStore {
  // Data
  resume: ResumeData;
  template: TemplateId;
  currentStep: number;
  isGenerating: boolean;
  error: string | null;

  // Step navigation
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

  // Education
  addEducation: () => void;
  updateEducation: (id: string, data: Partial<EducationEntry>) => void;
  removeEducation: (id: string) => void;

  // Skills
  setSkillCategory: (category: keyof Skills, values: string[]) => void;

  // Projects
  addProject: () => void;
  updateProject: (id: string, data: Partial<ProjectEntry>) => void;
  removeProject: (id: string) => void;
  addProjectBullet: (id: string) => void;
  updateProjectBullet: (id: string, index: number, value: string) => void;
  removeProjectBullet: (id: string, index: number) => void;

  // Certifications
  addCertification: () => void;
  updateCertification: (id: string, data: Partial<CertificationEntry>) => void;
  removeCertification: (id: string) => void;

  // Template
  setTemplate: (template: TemplateId) => void;

  // Generate
  setGenerating: (val: boolean) => void;
  setError: (err: string | null) => void;
}

const uid = () => Math.random().toString(36).slice(2, 9);

export const useResumeStore = create<ResumeStore>((set) => ({
  resume: defaultResume,
  template: "modern",
  currentStep: 1,
  isGenerating: false,
  error: null,

  setStep: (step) => set({ currentStep: step }),
  nextStep: () => set((s) => ({ currentStep: Math.min(s.currentStep + 1, 8) })),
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

  // ── Skills ──
  setSkillCategory: (category, values) =>
    set((s) => ({
      resume: { ...s.resume, skills: { ...s.resume.skills, [category]: values } },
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

  // ── Template & UI ──
  setTemplate: (template) => set({ template }),
  setGenerating: (val) => set({ isGenerating: val }),
  setError: (err) => set({ error: err }),
}));
