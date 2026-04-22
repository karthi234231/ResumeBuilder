export type HealthStatus = "ok" | "warn" | "error";

export interface HealthItem {
  id: string;
  label: string;
  detail: string;
  status: HealthStatus;
  step?: number; // which wizard step to jump to
  cta?: string;
}

export interface HealthResult {
  score: number; // 0–100
  grade: "A" | "B" | "C" | "D" | "F";
  items: HealthItem[];
}

function grade(score: number): HealthResult["grade"] {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 45) return "D";
  return "F";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function checkResumeHealth(resume: Record<string, any>): HealthResult {
  const items: HealthItem[] = [];

  // ── Personal info ────────────────────────────────────────────────────────
  const p = resume.personal ?? {};
  if (!p.name?.trim()) {
    items.push({ id: "name", label: "Name missing", detail: "Add your full name to the personal info section.", status: "error", step: 0, cta: "Add name" });
  } else {
    items.push({ id: "name", label: "Name present", detail: "Your full name is set.", status: "ok" });
  }

  if (!p.email?.trim()) {
    items.push({ id: "email", label: "Email missing", detail: "Add a professional email address.", status: "error", step: 0, cta: "Add email" });
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) {
    items.push({ id: "email", label: "Email format invalid", detail: "Check your email address format.", status: "warn", step: 0 });
  } else {
    items.push({ id: "email", label: "Email valid", detail: "Email address looks correct.", status: "ok" });
  }

  if (!p.phone?.trim()) {
    items.push({ id: "phone", label: "Phone missing", detail: "Add a contact phone number.", status: "warn", step: 0, cta: "Add phone" });
  } else {
    items.push({ id: "phone", label: "Phone present", detail: "Contact number is set.", status: "ok" });
  }

  const hasLinkedIn = !!p.linkedin?.trim();
  items.push({
    id: "linkedin",
    label: hasLinkedIn ? "LinkedIn URL present" : "LinkedIn URL missing",
    detail: hasLinkedIn ? "Recruiters will find your profile." : "Add your LinkedIn profile URL to increase credibility.",
    status: hasLinkedIn ? "ok" : "warn",
    step: 0,
    cta: hasLinkedIn ? undefined : "Add LinkedIn",
  });

  // ── Summary ──────────────────────────────────────────────────────────────
  const summary = (resume.summary ?? "").trim();
  if (!summary) {
    items.push({ id: "summary", label: "Professional summary missing", detail: "A 2–3 sentence summary dramatically increases interview rates.", status: "error", step: 1, cta: "Write summary" });
  } else if (summary.split(/\s+/).length < 20) {
    items.push({ id: "summary", label: "Summary too short", detail: "Aim for 30–60 words. Yours is under 20 words.", status: "warn", step: 1, cta: "Expand summary" });
  } else if (summary.split(/\s+/).length > 120) {
    items.push({ id: "summary", label: "Summary too long", detail: "Keep it under 80 words. Recruiters skim quickly.", status: "warn", step: 1 });
  } else {
    items.push({ id: "summary", label: "Professional summary looks good", detail: `${summary.split(/\s+/).length} words — well-sized.`, status: "ok" });
  }

  // ── Experience ───────────────────────────────────────────────────────────
  const exp: unknown[] = resume.experience ?? [];
  if (exp.length === 0) {
    items.push({ id: "experience", label: "No experience entries", detail: "Add at least one work experience entry.", status: "error", step: 2, cta: "Add experience" });
  } else {
    items.push({ id: "experience-count", label: `${exp.length} experience entr${exp.length === 1 ? "y" : "ies"}`, detail: "Experience section populated.", status: "ok" });

    // Check for bullet points
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const withBullets = (exp as any[]).filter((e) => (e.bullets ?? []).some((b: string) => b.trim().length > 0));
    if (withBullets.length < exp.length) {
      items.push({ id: "bullets", label: "Some roles have no bullet points", detail: "Add 2–4 bullet points per role describing your impact.", status: "warn", step: 2, cta: "Add bullets" });
    } else {
      items.push({ id: "bullets", label: "All roles have bullet points", detail: "Good — recruiters look for quantified achievements.", status: "ok" });
    }

    // Check for quantification
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const allBullets = (exp as any[]).flatMap((e) => e.bullets ?? []).join(" ");
    const hasNumbers = /\d+/.test(allBullets);
    items.push({
      id: "quantified",
      label: hasNumbers ? "Quantified achievements found" : "No numbers in bullets",
      detail: hasNumbers
        ? "You've used numbers/metrics — great for ATS and recruiters."
        : "Add metrics (%, $, X× faster) to at least 2 bullets to stand out.",
      status: hasNumbers ? "ok" : "warn",
      step: 2,
    });
  }

  // ── Education ────────────────────────────────────────────────────────────
  const edu: unknown[] = resume.education ?? [];
  if (edu.length === 0) {
    items.push({ id: "education", label: "No education entries", detail: "Add at least one education entry.", status: "warn", step: 3, cta: "Add education" });
  } else {
    items.push({ id: "education", label: `${edu.length} education entr${edu.length === 1 ? "y" : "ies"}`, detail: "Education section populated.", status: "ok" });
  }

  // ── Skills ───────────────────────────────────────────────────────────────
  const skills = resume.skills ?? {};
  const skillCount = [
    ...(skills.languages ?? []),
    ...(skills.frameworks ?? []),
    ...(skills.tools ?? []),
    ...(skills.databases ?? []),
    ...(skills.cloud ?? []),
    ...(skills.softSkills ?? []),
  ].filter(Boolean).length;

  if (skillCount === 0) {
    items.push({ id: "skills", label: "No skills listed", detail: "Add technical and soft skills — ATS systems rely heavily on keyword matching.", status: "error", step: 4, cta: "Add skills" });
  } else if (skillCount < 5) {
    items.push({ id: "skills", label: `Only ${skillCount} skill${skillCount === 1 ? "" : "s"} listed`, detail: "Add at least 8–12 skills for good ATS coverage.", status: "warn", step: 4 });
  } else {
    items.push({ id: "skills", label: `${skillCount} skills listed`, detail: "Strong skills section — good ATS keyword density.", status: "ok" });
  }

  // ── Projects ─────────────────────────────────────────────────────────────
  const projects: unknown[] = resume.projects ?? [];
  if (projects.length === 0) {
    items.push({ id: "projects", label: "No projects listed", detail: "Projects are powerful for early-career candidates and career changers.", status: "warn", step: 5, cta: "Add projects" });
  } else {
    items.push({ id: "projects", label: `${projects.length} project${projects.length === 1 ? "" : "s"} listed`, detail: "Projects section adds proof of work.", status: "ok" });
  }

  // ── Certifications ───────────────────────────────────────────────────────
  const certs: unknown[] = resume.certifications ?? [];
  items.push({
    id: "certs",
    label: certs.length > 0 ? `${certs.length} certification${certs.length === 1 ? "" : "s"} listed` : "No certifications",
    detail: certs.length > 0 ? "Certifications boost credibility." : "Add certifications (AWS, Google, NPTEL, Coursera) if you have them.",
    status: certs.length > 0 ? "ok" : "warn",
    step: 6,
  });

  // ── Score calculation ────────────────────────────────────────────────────
  const errorCount = items.filter((i) => i.status === "error").length;
  const warnCount = items.filter((i) => i.status === "warn").length;
  const okCount = items.filter((i) => i.status === "ok").length;
  const total = items.length;
  const raw = (okCount / total) * 100 - errorCount * 8 - warnCount * 3;
  const score = Math.max(0, Math.min(100, Math.round(raw)));

  return { score, grade: grade(score), items };
}
