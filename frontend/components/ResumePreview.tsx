"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import {
  ResumeData, TemplateId, SectionStyle, ResumeStyles, DEFAULT_SECTION_ORDER,
  CustomSection, ExperienceEntry, ProjectEntry,
} from "@/types/resume";
import { InlineEditableField } from "@/components/InlineEditableField";

interface Props { resume: ResumeData; template: TemplateId; editable?: boolean; }

// ── Inline-edit context (only present when editable=true) ─────────────────────
interface EditCtx {
  setSummary: (s: string) => void;
  updateExperienceBullet: (id: string, i: number, v: string) => void;
  updateExperience: (id: string, data: Partial<ExperienceEntry>) => void;
  updateProjectBullet: (id: string, i: number, v: string) => void;
  updateProject: (id: string, data: Partial<ProjectEntry>) => void;
}

// ── Inline bullet row with delete affordance ──────────────────────────────────
function EditableBullet({
  text, onChange, onEnter, onDelete, cfg, ariaLabel,
}: {
  text: string;
  onChange: (v: string) => void;
  onEnter: () => void;
  onDelete: () => void;
  cfg: TC;
  ariaLabel?: string;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      style={{ display: "flex", alignItems: "flex-start", marginBottom: 1.5 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span style={{ width: 12, flexShrink: 0, fontSize: cfg.bodySize, lineHeight: cfg.lh, color: cfg.body }}>•</span>
      <InlineEditableField
        value={text}
        onChange={onChange}
        onEnter={onEnter}
        onDeleteEmpty={onDelete}
        style={{ fontSize: cfg.bodySize, lineHeight: cfg.lh, color: cfg.body, flex: 1 }}
        ariaLabel={ariaLabel}
      />
      {hovered && (
        <button
          onClick={onDelete}
          tabIndex={-1}
          aria-label="Delete bullet"
          style={{
            flexShrink: 0, color: "#94a3b8", fontSize: 11, lineHeight: 1,
            background: "none", border: "none", cursor: "pointer",
            paddingLeft: 3, marginTop: 2,
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#94a3b8"; }}
        >
          ×
        </button>
      )}
    </div>
  );
}

// ── "Add bullet" row shown at the bottom of each bullet list in edit mode ─────
function AddBulletRow({ onClick, cfg }: { onClick: () => void; cfg: TC }) {
  return (
    <div style={{ paddingLeft: 12, marginTop: 2 }}>
      <button
        onClick={onClick}
        tabIndex={-1}
        style={{
          fontSize: cfg.smallSize, color: "#94a3b8",
          background: "none", border: "none", cursor: "pointer", padding: 0,
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6366f1"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#94a3b8"; }}
      >
        + add bullet
      </button>
    </div>
  );
}

// ── Template design token config ──────────────────────────────────────────────
interface TC {
  font: string;
  nameSize: number;
  nameColor: string;
  nameBold: boolean;
  nameItalic: boolean;
  nameAlign: "left" | "center";
  nameTrack: string;
  accent: string;
  body: string;
  muted: string;
  secSize: number;
  // "rule"=thin black rule | "colorRule"=accent-colored rule | "filled"=bg banner
  // "leftbar"=vertical bar | "numbered"=01 02 | "underline"=bottom only | "doublerule"=double lines
  secVariant: "rule" | "colorRule" | "filled" | "leftbar" | "numbered" | "underline" | "doublerule";
  secRuleW: number;
  entryTitleSize: number;
  bodySize: number;
  smallSize: number;
  lh: number;
  entryGap: number;
  compFirst: boolean;     // show company before title (classic style)
  headerVariant: "left" | "center" | "darkband";
  headerBar: boolean;     // full-width accent bar after header (modern)
  headerDoubleRule: boolean; // double rule in centered header (classic)
}

const CFG: Record<string, TC> = {
  minimal: {
    font: "Georgia, 'Times New Roman', serif",
    nameSize: 22, nameColor: "#1a1a1a", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#1a1a1a", body: "#1a1a1a", muted: "#666666",
    secSize: 10.5, secVariant: "rule", secRuleW: 0.6,
    entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
  modern: {
    font: "'Helvetica Neue', 'Segoe UI', Arial, sans-serif",
    nameSize: 24, nameColor: "#4f46e5", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#4f46e5", body: "#111827", muted: "#6b7280",
    secSize: 11, secVariant: "colorRule", secRuleW: 1.5,
    entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: false, headerVariant: "left", headerBar: true, headerDoubleRule: false,
  },
  classic: {
    font: "Palatino, 'Book Antiqua', Georgia, serif",
    nameSize: 22, nameColor: "#1e293b", nameBold: true, nameItalic: false,
    nameAlign: "center", nameTrack: "0.04em",
    accent: "#1e293b", body: "#1e293b", muted: "#64748b",
    secSize: 10.5, secVariant: "rule", secRuleW: 0.7,
    entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: true, headerVariant: "center", headerBar: false, headerDoubleRule: true,
  },
  executive: {
    font: "'Helvetica Neue', Arial, sans-serif",
    nameSize: 22, nameColor: "#ffffff", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#1a1a1a", body: "#1a1a1a", muted: "#777777",
    secSize: 11, secVariant: "rule", secRuleW: 0.8,
    entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: false, headerVariant: "darkband", headerBar: false, headerDoubleRule: false,
  },
  academic: {
    font: "Georgia, 'Times New Roman', serif",
    nameSize: 24, nameColor: "#1e3a5f", nameBold: true, nameItalic: false,
    nameAlign: "center", nameTrack: "0.02em",
    accent: "#1e3a5f", body: "#1a1a1a", muted: "#555555",
    secSize: 10, secVariant: "doublerule", secRuleW: 0.4,
    entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.5, entryGap: 5,
    compFirst: false, headerVariant: "center", headerBar: false, headerDoubleRule: false,
  },
  tech: {
    font: "'Helvetica Neue', Arial, sans-serif",
    nameSize: 22, nameColor: "#0ea5e9", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#0ea5e9", body: "#0f172a", muted: "#64748b",
    secSize: 10.5, secVariant: "colorRule", secRuleW: 1,
    entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
  bold: {
    font: "'Helvetica Neue', Arial, sans-serif",
    nameSize: 30, nameColor: "#111827", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#dc2626", body: "#111827", muted: "#6b7280",
    secSize: 11, secVariant: "leftbar", secRuleW: 3,
    entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 7,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
  elegant: {
    font: "Palatino, Georgia, serif",
    nameSize: 24, nameColor: "#92400e", nameBold: false, nameItalic: true,
    nameAlign: "left", nameTrack: "0.01em",
    accent: "#92400e", body: "#1a1a1a", muted: "#92400e",
    secSize: 11, secVariant: "colorRule", secRuleW: 0.5,
    entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.55, entryGap: 6,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
  compact: {
    font: "'Arial Narrow', Arial, 'Helvetica Neue', sans-serif",
    nameSize: 18, nameColor: "#1a1a1a", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#374151", body: "#1a1a1a", muted: "#6b7280",
    secSize: 9.5, secVariant: "rule", secRuleW: 0.5,
    entryTitleSize: 9.5, bodySize: 8.5, smallSize: 8, lh: 1.3, entryGap: 4,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
  swiss: {
    font: "'Helvetica Neue', Helvetica, Arial, sans-serif",
    nameSize: 26, nameColor: "#0f172a", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "0.05em",
    accent: "#0f172a", body: "#0f172a", muted: "#64748b",
    secSize: 11, secVariant: "numbered", secRuleW: 0.5,
    entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
  sharp: {
    font: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
    nameSize: 22, nameColor: "#0f172a", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#0f172a", body: "#1a1a1a", muted: "#94a3b8",
    secSize: 11, secVariant: "underline", secRuleW: 1.5,
    entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
  stellar: {
    font: "Georgia, Palatino, serif",
    nameSize: 22, nameColor: "#6d28d9", nameBold: true, nameItalic: false,
    nameAlign: "left", nameTrack: "normal",
    accent: "#6d28d9", body: "#1a1a1a", muted: "#6b7280",
    secSize: 10.5, secVariant: "filled", secRuleW: 0,
    entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6,
    compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false,
  },
};

// ── Section-specific label overrides ─────────────────────────────────────────
const SEC_LABELS: Partial<Record<string, Partial<Record<string, string>>>> = {
  classic:  { summary: "Professional Summary", experience: "Professional Experience", skills: "Technical Skills", certifications: "Certifications & Achievements" },
  academic: { summary: "Profile", experience: "Professional Experience", education: "Academic Background" },
  elegant:  { certifications: "Awards & Achievements" },
  tech:     { skills: "Tech Stack" },
};
const DEFAULT_LABELS: Record<string, string> = {
  summary: "Summary", experience: "Experience", education: "Education",
  skills: "Skills", projects: "Projects", certifications: "Certifications",
  achievements: "Achievements",
};
function secLabel(tmpl: string, key: string) {
  return SEC_LABELS[tmpl]?.[key] ?? DEFAULT_LABELS[key] ?? key;
}

// ── Font family map (for per-section style overrides from SectionStylePanel) ─
const FONT_FAMILY_MAP: Record<NonNullable<SectionStyle["fontFamily"]>, string> = {
  sans:      "'Helvetica Neue', 'Segoe UI', Arial, sans-serif",
  serif:     "Georgia, Palatino, 'Times New Roman', serif",
  mono:      "'Courier New', 'Lucida Console', monospace",
  condensed: "'Arial Narrow', 'Helvetica Neue', Arial, sans-serif",
};

function sectionWrapStyle(style?: SectionStyle): React.CSSProperties {
  const css: React.CSSProperties = {};
  if (style?.scale && Math.abs(style.scale - 1) > 0.01) css.zoom = style.scale;
  if (style?.fontFamily) css.fontFamily = FONT_FAMILY_MAP[style.fontFamily];
  return css;
}

const dot = "·";

// ── Section Heading ──────────────────────────────────────────────────────────
function SectionHead({ title, cfg, accent, idx }: { title: string; cfg: TC; accent: string; idx: number }) {
  const headBase: React.CSSProperties = {
    fontSize: cfg.secSize,
    fontWeight: 700,
    letterSpacing: "0.07em",
    textTransform: "uppercase",
    lineHeight: 1.2,
  };

  if (cfg.secVariant === "filled") {
    return (
      <div style={{
        backgroundColor: accent,
        color: "#ffffff",
        fontSize: cfg.secSize,
        fontWeight: 700,
        letterSpacing: "0.07em",
        textTransform: "uppercase",
        padding: "3px 7px",
        marginTop: 9, marginBottom: 5,
      }}>
        {title}
      </div>
    );
  }

  if (cfg.secVariant === "leftbar") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 9, marginBottom: 5 }}>
        <div style={{ width: cfg.secRuleW, height: 15, backgroundColor: accent, flexShrink: 0 }} />
        <span style={{ ...headBase, color: cfg.body }}>{title}</span>
        <div style={{ flex: 1, height: 0.5, backgroundColor: "#e5e7eb", marginLeft: 2 }} />
      </div>
    );
  }

  if (cfg.secVariant === "numbered") {
    const num = String(idx + 1).padStart(2, "0");
    return (
      <div style={{ marginTop: 9, marginBottom: 5 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: cfg.secSize - 0.5, fontWeight: 700, color: accent, fontVariantNumeric: "tabular-nums" as const }}>
            {num}
          </span>
          <span style={{ ...headBase, color: cfg.body }}>{title}</span>
        </div>
        <div style={{ height: cfg.secRuleW, backgroundColor: accent, marginTop: 2 }} />
      </div>
    );
  }

  if (cfg.secVariant === "underline") {
    return (
      <div style={{
        ...headBase, color: accent,
        borderBottom: `${cfg.secRuleW}px solid ${accent}`,
        paddingBottom: 2, marginTop: 9, marginBottom: 5,
      }}>
        {title}
      </div>
    );
  }

  if (cfg.secVariant === "doublerule") {
    return (
      <div style={{ marginTop: 9, marginBottom: 5 }}>
        <div style={{ height: 0.8, backgroundColor: accent, marginBottom: 1.5 }} />
        <span style={{ ...headBase, color: accent, display: "block", paddingBottom: 1.5 }}>{title}</span>
        <div style={{ height: 0.4, backgroundColor: accent }} />
      </div>
    );
  }

  // "rule" and "colorRule"
  const textColor = cfg.secVariant === "colorRule" ? accent : cfg.body;
  const ruleColor = cfg.secVariant === "colorRule" ? accent : cfg.accent;
  return (
    <div style={{ marginTop: 9, marginBottom: 5 }}>
      <span style={{ ...headBase, color: textColor, display: "block", marginBottom: 1.5 }}>{title}</span>
      <div style={{ height: cfg.secRuleW, backgroundColor: ruleColor }} />
    </div>
  );
}

// ── Header ───────────────────────────────────────────────────────────────────
function Header({ resume, cfg, accent }: { resume: ResumeData; cfg: TC; accent: string }) {
  const p = resume.personal;
  const contactParts = [p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio].filter(Boolean);
  const contactStr   = contactParts.join(` ${dot} `);

  if (cfg.headerVariant === "darkband") {
    return (
      <div style={{
        margin: "-16mm -14mm 10px -14mm",
        padding: "12px 14mm",
        backgroundColor: "#1a1a1a",
        lineHeight: 1.2,
      }}>
        <div style={{
          fontSize: cfg.nameSize, fontWeight: 700, color: "#ffffff",
          letterSpacing: cfg.nameTrack, marginBottom: 4,
        }}>
          {p.name || "Your Name"}
        </div>
        <div style={{ fontSize: cfg.smallSize, color: "#aaaaaa" }}>{contactStr}</div>
      </div>
    );
  }

  if (cfg.nameAlign === "center") {
    return (
      <div style={{ textAlign: "center", marginBottom: 8 }}>
        <div style={{
          fontSize: cfg.nameSize, fontWeight: cfg.nameBold ? 700 : 400,
          fontStyle: cfg.nameItalic ? "italic" : "normal",
          color: cfg.nameColor, letterSpacing: cfg.nameTrack, marginBottom: 3,
        }}>
          {p.name || "Your Name"}
        </div>
        <div style={{ fontSize: cfg.smallSize, color: cfg.muted, marginBottom: 4 }}>{contactStr}</div>
        {cfg.headerDoubleRule ? (
          <>
            <div style={{ height: 1.5, backgroundColor: accent, marginBottom: 1.5 }} />
            <div style={{ height: 0.4, backgroundColor: accent }} />
          </>
        ) : (
          <div style={{ height: 1, backgroundColor: accent }} />
        )}
      </div>
    );
  }

  // left-aligned header
  return (
    <div style={{ marginBottom: cfg.headerBar ? 0 : 8 }}>
      <div style={{
        fontSize: cfg.nameSize, fontWeight: cfg.nameBold ? 700 : 400,
        fontStyle: cfg.nameItalic ? "italic" : "normal",
        color: cfg.nameColor, letterSpacing: cfg.nameTrack, marginBottom: 3, lineHeight: 1.1,
      }}>
        {p.name || "Your Name"}
      </div>
      <div style={{ fontSize: cfg.smallSize, color: cfg.muted }}>{contactStr}</div>
      {cfg.headerBar && (
        <div style={{ height: 1.5, backgroundColor: accent, marginTop: 5 }} />
      )}
    </div>
  );
}

// ── Section renderers ─────────────────────────────────────────────────────────
function renderSummary(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (!resume.summary && !ctx) return null;
  const pStyle: React.CSSProperties = {
    fontSize: cfg.bodySize, lineHeight: cfg.lh, color: cfg.body, marginBottom: cfg.entryGap + 2,
  };
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} />
      {ctx ? (
        <InlineEditableField
          value={resume.summary}
          onChange={ctx.setSummary}
          multiline
          placeholder="Write your professional summary…"
          style={pStyle}
          ariaLabel="Professional summary"
        />
      ) : (
        <p style={pStyle}>{resume.summary}</p>
      )}
    </>
  );
}

function renderExperience(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (resume.experience.length === 0) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} />
      {resume.experience.map((job) => {
        const primaryLabel   = cfg.compFirst ? job.company : job.title;
        const secondaryLabel = cfg.compFirst ? job.title   : job.company;
        const secondaryColor = cfg.compFirst ? cfg.muted   : accent;
        return (
          <div key={job.id} style={{ marginBottom: cfg.entryGap }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>{primaryLabel}</span>
              <span style={{ fontSize: cfg.smallSize, color: cfg.muted }}>
                {job.startDate}{job.startDate ? " — " : ""}{job.current ? "Present" : job.endDate}
              </span>
            </div>
            {secondaryLabel && (
              <div style={{ fontSize: cfg.bodySize - 0.5, color: secondaryColor, fontStyle: "italic", marginBottom: 2 }}>
                {secondaryLabel}{job.location ? `, ${job.location}` : ""}
              </div>
            )}
            {ctx ? (
              <>
                {job.bullets.map((b, i) => (
                  <EditableBullet
                    key={`${job.id}-${i}`}
                    text={b}
                    onChange={(v) => ctx.updateExperienceBullet(job.id, i, v)}
                    onEnter={() => {
                      const nb = [...job.bullets];
                      nb.splice(i + 1, 0, "");
                      ctx.updateExperience(job.id, { bullets: nb });
                    }}
                    onDelete={() => {
                      if (job.bullets.length <= 1) return;
                      ctx.updateExperience(job.id, { bullets: job.bullets.filter((_, bi) => bi !== i) });
                    }}
                    cfg={cfg}
                    ariaLabel={`Bullet ${i + 1} for ${job.company || job.title}`}
                  />
                ))}
                <AddBulletRow
                  onClick={() => ctx.updateExperience(job.id, { bullets: [...job.bullets, ""] })}
                  cfg={cfg}
                />
              </>
            ) : (
              <>
                {job.bullets.filter(Boolean).map((b, i) => (
                  <div key={i} style={{ fontSize: cfg.bodySize, paddingLeft: 10, marginBottom: 1.5, lineHeight: cfg.lh, color: cfg.body }}>
                    • {b}
                  </div>
                ))}
              </>
            )}
          </div>
        );
      })}
    </>
  );
}

function renderEducation(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number): JSX.Element | null {
  if (resume.education.length === 0) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} />
      {resume.education.map((edu) => (
        <div key={edu.id} style={{ marginBottom: cfg.entryGap }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>{edu.degree}</span>
            <span style={{ fontSize: cfg.smallSize, color: cfg.muted }}>
              {edu.startDate}{edu.startDate ? " — " : ""}{edu.endDate}
            </span>
          </div>
          <div style={{ fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic" }}>
            {edu.institution}{edu.location ? `, ${edu.location}` : ""}
            {edu.gpa ? <span style={{ color: cfg.muted }}> {dot} GPA: {edu.gpa}</span> : null}
          </div>
          {edu.honors && (
            <div style={{ fontSize: cfg.smallSize, color: cfg.muted }}>{edu.honors}</div>
          )}
        </div>
      ))}
    </>
  );
}

function renderSkills(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number): JSX.Element | null {
  const s = resume.skills;
  const rows = [
    { label: "Languages",     items: s.languages  },
    { label: "Frameworks",    items: s.frameworks },
    { label: "Databases",     items: s.databases  },
    { label: "Cloud & DevOps", items: s.cloud     },
    { label: "Tools",         items: s.tools      },
  ].filter((r) => r.items.length > 0);
  if (rows.length === 0) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} />
      <div style={{ fontSize: cfg.bodySize, lineHeight: cfg.lh + 0.1 }}>
        {rows.map(({ label, items }) => (
          <div key={label} style={{ marginBottom: 2, color: cfg.body }}>
            <span style={{ fontWeight: 700, color: accent }}>{label}: </span>
            {items.join(", ")}
          </div>
        ))}
      </div>
    </>
  );
}

function renderProjects(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (resume.projects.length === 0) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} />
      {resume.projects.map((proj) => (
        <div key={proj.id} style={{ marginBottom: cfg.entryGap }}>
          <div style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>
            {proj.name}
            {proj.tech.length > 0 && (
              <span style={{ fontWeight: 400, fontStyle: "italic", color: cfg.muted, fontSize: cfg.bodySize - 0.5 }}>
                {" "}{dot} {proj.tech.join(", ")}
              </span>
            )}
          </div>
          {proj.description && (
            <div style={{ fontSize: cfg.bodySize - 0.5, color: cfg.muted, marginBottom: 1 }}>{proj.description}</div>
          )}
          {ctx ? (
            <>
              {proj.bullets.map((b, i) => (
                <EditableBullet
                  key={`${proj.id}-${i}`}
                  text={b}
                  onChange={(v) => ctx.updateProjectBullet(proj.id, i, v)}
                  onEnter={() => {
                    const nb = [...proj.bullets];
                    nb.splice(i + 1, 0, "");
                    ctx.updateProject(proj.id, { bullets: nb });
                  }}
                  onDelete={() => {
                    if (proj.bullets.length <= 1) return;
                    ctx.updateProject(proj.id, { bullets: proj.bullets.filter((_, bi) => bi !== i) });
                  }}
                  cfg={cfg}
                  ariaLabel={`Bullet ${i + 1} for ${proj.name}`}
                />
              ))}
              <AddBulletRow
                onClick={() => ctx.updateProject(proj.id, { bullets: [...proj.bullets, ""] })}
                cfg={cfg}
              />
            </>
          ) : (
            <>
              {proj.bullets.filter(Boolean).map((b, i) => (
                <div key={i} style={{ fontSize: cfg.bodySize, paddingLeft: 10, marginBottom: 1.5, lineHeight: cfg.lh, color: cfg.body }}>
                  • {b}
                </div>
              ))}
            </>
          )}
        </div>
      ))}
    </>
  );
}

function renderCertifications(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number): JSX.Element | null {
  if (resume.certifications.length === 0) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} />
      {resume.certifications.map((cert) => (
        <div key={cert.id} style={{ display: "flex", justifyContent: "space-between", fontSize: cfg.bodySize, marginBottom: 2.5, color: cfg.body }}>
          <span><strong>{cert.name}</strong>{cert.issuer ? ` — ${cert.issuer}` : ""}</span>
          {cert.date && <span style={{ color: cfg.muted, fontSize: cfg.smallSize }}>{cert.date}</span>}
        </div>
      ))}
    </>
  );
}

function renderAchievements(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number): JSX.Element | null {
  const list = resume.achievements ?? [];
  if (list.length === 0) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} />
      {list.map((ach) => (
        <div key={ach.id} style={{ marginBottom: cfg.entryGap, color: cfg.body }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: cfg.bodySize }}>
            <span>
              <strong>{ach.title}</strong>
              {ach.issuer ? ` — ${ach.issuer}` : ""}
            </span>
            {ach.date && <span style={{ color: cfg.muted, fontSize: cfg.smallSize }}>{ach.date}</span>}
          </div>
          {ach.description && (
            <div style={{ fontSize: cfg.bodySize - 0.5, color: cfg.muted, marginTop: 1 }}>{ach.description}</div>
          )}
        </div>
      ))}
    </>
  );
}

function renderCustomSectionDirect(cs: CustomSection, cfg: TC, accent: string, idx: number): JSX.Element | null {
  if (!cs.label || cs.entries.length === 0) return null;
  return (
    <>
      <SectionHead title={cs.label} cfg={cfg} accent={accent} idx={idx} />
      {cs.entries.map((entry) => (
        <div key={entry.id} style={{ marginBottom: cfg.entryGap }}>
          {(entry.title || entry.subtitle || entry.date) && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>{entry.title}</span>
              {entry.date && (
                <span style={{ fontSize: cfg.smallSize, color: cfg.muted }}>{entry.date}</span>
              )}
            </div>
          )}
          {entry.subtitle && (
            <div style={{ fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic", marginBottom: 2 }}>
              {entry.subtitle}
            </div>
          )}
          {entry.bullets.filter(Boolean).map((b, i) => (
            <div key={i} style={{ fontSize: cfg.bodySize, paddingLeft: 10, marginBottom: 1.5, lineHeight: cfg.lh, color: cfg.body }}>
              • {b}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

// ── Section dispatcher ────────────────────────────────────────────────────────
type Renderer = (resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx) => JSX.Element | null;

const SECTION_RENDERERS: Record<string, Renderer> = {
  summary:        renderSummary,
  experience:     renderExperience,
  education:      renderEducation,
  skills:         renderSkills,
  projects:       renderProjects,
  certifications: renderCertifications,
  achievements:   renderAchievements,
};

// ── Public component ──────────────────────────────────────────────────────────
export default function ResumePreview({ resume, template, editable = false }: Props) {
  const {
    sectionOrder, styles,
    setSummary,
    updateExperienceBullet, updateExperience,
    updateProjectBullet,   updateProject,
  } = useResumeStore();

  const ctx: EditCtx | undefined = editable
    ? { setSummary, updateExperienceBullet, updateExperience, updateProjectBullet, updateProject }
    : undefined;

  const cfg            = CFG[template] ?? CFG.minimal;
  const effectiveOrder = sectionOrder.length > 0 ? sectionOrder : [...DEFAULT_SECTION_ORDER];

  return (
    <div
      style={{
        width: "210mm",
        minHeight: "297mm",
        background: "white",
        padding: "16mm 14mm",
        boxShadow: "0 4px 32px rgba(0,0,0,0.12)",
        borderRadius: 4,
        position: "relative",
        boxSizing: "border-box",
        fontFamily: cfg.font,
        lineHeight: cfg.lh,
        color: cfg.body,
      }}
      className="resume-preview"
    >
      <Header resume={resume} cfg={cfg} accent={cfg.accent} />

      {effectiveOrder.map((key, idx) => {
        const renderer = SECTION_RENDERERS[key];
        const sStyle       = styles[key as keyof ResumeStyles] as SectionStyle | undefined;
        const effectiveAcc = sStyle?.headingColor ?? cfg.accent;
        const content = renderer
          ? renderer(resume, cfg, effectiveAcc, secLabel(template, key), idx, ctx)
          : null;
        if (!content) return null;
        return (
          <div key={key} style={sectionWrapStyle(sStyle)}>
            {content}
          </div>
        );
      })}

      {/* Custom sections — rendered after the ordered sections */}
      {(resume.customSections ?? []).map((cs, idx) => {
        const content = renderCustomSectionDirect(cs, cfg, cfg.accent, effectiveOrder.length + idx);
        if (!content) return null;
        return (
          <div key={cs.id}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
