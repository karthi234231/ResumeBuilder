"use client";
import { useState, Fragment } from "react";
import { useResumeStore } from "@/store/resumeStore";
import {
  ResumeData, TemplateId, SectionStyle, ResumeStyles, DEFAULT_SECTION_ORDER,
  CustomSection, ExperienceEntry, ProjectEntry, Skills,
  Personal, EducationEntry, CertificationEntry, AchievementEntry,
} from "@/types/resume";
import { InlineEditableField } from "@/components/InlineEditableField";
import { RichEditableField } from "@/components/RichEditableField";

interface Props { resume: ResumeData; template: TemplateId; editable?: boolean; }

// ── Inline-edit context (only present when editable=true) ─────────────────────
interface EditCtx {
  setSummary: (s: string) => void;
  setPersonal: (data: Partial<Personal>) => void;
  setSectionLabel: (key: string, label: string) => void;
  setSkillCategory: (category: keyof Skills, values: string[]) => void;
  updateExperienceBullet: (id: string, i: number, v: string) => void;
  updateExperience: (id: string, data: Partial<ExperienceEntry>) => void;
  moveExperienceBullet: (id: string, from: number, to: number) => void;
  addExperience: () => void;
  removeExperience: (id: string) => void;
  updateEducation: (id: string, data: Partial<EducationEntry>) => void;
  addEducation: () => void;
  removeEducation: (id: string) => void;
  updateProjectBullet: (id: string, i: number, v: string) => void;
  updateProject: (id: string, data: Partial<ProjectEntry>) => void;
  moveProjectBullet: (id: string, from: number, to: number) => void;
  addProject: () => void;
  removeProject: (id: string) => void;
  updateCertification: (id: string, data: Partial<CertificationEntry>) => void;
  addCertification: () => void;
  removeCertification: (id: string) => void;
  updateAchievement: (id: string, data: Partial<AchievementEntry>) => void;
  addAchievement: () => void;
  removeAchievement: (id: string) => void;
  updateCustomSection: (id: string, data: Partial<CustomSection>) => void;
}

// ── Shorthand inline editable ─────────────────────────────────────────────────
function F({
  value, onChange, placeholder = "", style, ariaLabel, multiline,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
  multiline?: boolean;
}) {
  return (
    <InlineEditableField
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      multiline={multiline}
      style={style}
      ariaLabel={ariaLabel ?? placeholder}
    />
  );
}

// ── Drag handle icon ─────────────────────────────────────────────────────────
const DragHandle = () => (
  <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" className="text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing shrink-0">
    <circle cx="3" cy="3"  r="1.2"/><circle cx="7" cy="3"  r="1.2"/>
    <circle cx="3" cy="7"  r="1.2"/><circle cx="7" cy="7"  r="1.2"/>
    <circle cx="3" cy="11" r="1.2"/><circle cx="7" cy="11" r="1.2"/>
  </svg>
);

// ── Editable bullet row ───────────────────────────────────────────────────────
function EditableBullet({
  text, onChange, onEnter, onDelete, onReorder, index, cfg, ariaLabel,
}: {
  text: string;
  onChange: (v: string) => void;
  onEnter: () => void;
  onDelete: () => void;
  onReorder: (from: number, to: number) => void;
  index: number;
  cfg: TC;
  ariaLabel?: string;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      draggable
      onDragStart={(e) => { e.dataTransfer.setData("bullet-index", String(index)); }}
      onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderTop = "2px solid #6366f1"; }}
      onDragLeave={(e) => { e.currentTarget.style.borderTop = ""; }}
      onDrop={(e) => {
        e.currentTarget.style.borderTop = "";
        const from = parseInt(e.dataTransfer.getData("bullet-index"), 10);
        if (!isNaN(from) && from !== index) onReorder(from, index);
      }}
      style={{ display: "flex", alignItems: "flex-start", gap: 4, cursor: "default", marginBottom: 1.5 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <DragHandle />
      <span style={{ width: 12, flexShrink: 0, fontSize: cfg.bodySize, lineHeight: cfg.lh, color: cfg.body }}>•</span>
      <RichEditableField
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
            background: "none", border: "none", cursor: "pointer", paddingLeft: 3, marginTop: 2,
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#94a3b8"; }}
        >×</button>
      )}
    </div>
  );
}

// ── "Add bullet" ghost row ────────────────────────────────────────────────────
function AddBulletRow({ onClick, cfg }: { onClick: () => void; cfg: TC }) {
  return (
    <div style={{ paddingLeft: 12, marginTop: 2 }}>
      <button
        onClick={onClick}
        tabIndex={-1}
        style={{ fontSize: cfg.smallSize, color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6366f1"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#94a3b8"; }}
      >+ add bullet</button>
    </div>
  );
}

// ── Editable contact line ─────────────────────────────────────────────────────
const CONTACT_FIELDS: Array<{ key: keyof Personal; placeholder: string }> = [
  { key: "email",     placeholder: "email"    },
  { key: "phone",     placeholder: "phone"    },
  { key: "location",  placeholder: "city"     },
  { key: "linkedin",  placeholder: "linkedin" },
  { key: "github",    placeholder: "github"   },
  { key: "portfolio", placeholder: "website"  },
];

function EditableContactLine({ p, ctx, style }: { p: Personal; ctx: EditCtx; style: React.CSSProperties }) {
  return (
    <div style={{ ...style, display: "flex", flexWrap: "wrap", alignItems: "center" }}>
      {CONTACT_FIELDS.map(({ key, placeholder }, i) => (
        <Fragment key={key}>
          <F
            value={p[key] as string}
            onChange={(v) => ctx.setPersonal({ [key]: v })}
            placeholder={placeholder}
            style={{ ...style, display: "inline-block", minWidth: 18 }}
            ariaLabel={placeholder}
          />
          {i < CONTACT_FIELDS.length - 1 && (
            <span style={{ color: style.color as string, opacity: 0.5, margin: "0 2px" }}>·</span>
          )}
        </Fragment>
      ))}
    </div>
  );
}

// ── Template design tokens ────────────────────────────────────────────────────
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
  secVariant: "rule" | "colorRule" | "filled" | "leftbar" | "numbered" | "underline" | "doublerule";
  secRuleW: number;
  entryTitleSize: number;
  bodySize: number;
  smallSize: number;
  lh: number;
  entryGap: number;
  compFirst: boolean;
  headerVariant: "left" | "center" | "darkband";
  headerBar: boolean;
  headerDoubleRule: boolean;
}

const CFG: Record<string, TC> = {
  minimal:   { font: "Georgia, 'Times New Roman', serif", nameSize: 22, nameColor: "#1a1a1a", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#1a1a1a", body: "#1a1a1a", muted: "#666666", secSize: 10.5, secVariant: "rule", secRuleW: 0.6, entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
  modern:    { font: "'Helvetica Neue', 'Segoe UI', Arial, sans-serif", nameSize: 24, nameColor: "#4f46e5", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#4f46e5", body: "#111827", muted: "#6b7280", secSize: 11, secVariant: "colorRule", secRuleW: 1.5, entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: false, headerVariant: "left", headerBar: true, headerDoubleRule: false },
  classic:   { font: "Palatino, 'Book Antiqua', Georgia, serif", nameSize: 22, nameColor: "#1e293b", nameBold: true, nameItalic: false, nameAlign: "center", nameTrack: "0.04em", accent: "#1e293b", body: "#1e293b", muted: "#64748b", secSize: 10.5, secVariant: "rule", secRuleW: 0.7, entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: true, headerVariant: "center", headerBar: false, headerDoubleRule: true },
  executive: { font: "'Helvetica Neue', Arial, sans-serif", nameSize: 22, nameColor: "#ffffff", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#1a1a1a", body: "#1a1a1a", muted: "#777777", secSize: 11, secVariant: "rule", secRuleW: 0.8, entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: false, headerVariant: "darkband", headerBar: false, headerDoubleRule: false },
  academic:  { font: "Georgia, 'Times New Roman', serif", nameSize: 24, nameColor: "#1e3a5f", nameBold: true, nameItalic: false, nameAlign: "center", nameTrack: "0.02em", accent: "#1e3a5f", body: "#1a1a1a", muted: "#555555", secSize: 10, secVariant: "doublerule", secRuleW: 0.4, entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.5, entryGap: 5, compFirst: false, headerVariant: "center", headerBar: false, headerDoubleRule: false },
  tech:      { font: "'Helvetica Neue', Arial, sans-serif", nameSize: 22, nameColor: "#0ea5e9", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#0ea5e9", body: "#0f172a", muted: "#64748b", secSize: 10.5, secVariant: "colorRule", secRuleW: 1, entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
  bold:      { font: "'Helvetica Neue', Arial, sans-serif", nameSize: 30, nameColor: "#111827", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#dc2626", body: "#111827", muted: "#6b7280", secSize: 11, secVariant: "leftbar", secRuleW: 3, entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 7, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
  elegant:   { font: "Palatino, Georgia, serif", nameSize: 24, nameColor: "#92400e", nameBold: false, nameItalic: true, nameAlign: "left", nameTrack: "0.01em", accent: "#92400e", body: "#1a1a1a", muted: "#92400e", secSize: 11, secVariant: "colorRule", secRuleW: 0.5, entryTitleSize: 10, bodySize: 9.5, smallSize: 9, lh: 1.55, entryGap: 6, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
  compact:   { font: "'Arial Narrow', Arial, 'Helvetica Neue', sans-serif", nameSize: 18, nameColor: "#1a1a1a", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#374151", body: "#1a1a1a", muted: "#6b7280", secSize: 9.5, secVariant: "rule", secRuleW: 0.5, entryTitleSize: 9.5, bodySize: 8.5, smallSize: 8, lh: 1.3, entryGap: 4, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
  swiss:     { font: "'Helvetica Neue', Helvetica, Arial, sans-serif", nameSize: 26, nameColor: "#0f172a", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "0.05em", accent: "#0f172a", body: "#0f172a", muted: "#64748b", secSize: 11, secVariant: "numbered", secRuleW: 0.5, entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
  sharp:     { font: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif", nameSize: 22, nameColor: "#0f172a", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#0f172a", body: "#1a1a1a", muted: "#94a3b8", secSize: 11, secVariant: "underline", secRuleW: 1.5, entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
  stellar:   { font: "Georgia, Palatino, serif", nameSize: 22, nameColor: "#6d28d9", nameBold: true, nameItalic: false, nameAlign: "left", nameTrack: "normal", accent: "#6d28d9", body: "#1a1a1a", muted: "#6b7280", secSize: 10.5, secVariant: "filled", secRuleW: 0, entryTitleSize: 10.5, bodySize: 9.5, smallSize: 9, lh: 1.45, entryGap: 6, compFirst: false, headerVariant: "left", headerBar: false, headerDoubleRule: false },
};

// ── Section label resolution (user override > template > default) ─────────────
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
function secLabel(tmpl: string, key: string, userLabels: Record<string, string> = {}) {
  return userLabels[key] ?? SEC_LABELS[tmpl]?.[key] ?? DEFAULT_LABELS[key] ?? key;
}

// ── Font family map ───────────────────────────────────────────────────────────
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

// ── Section Heading — title text editable when onEditTitle is provided ────────
function SectionHead({
  title, cfg, accent, idx, onEditTitle,
}: {
  title: string; cfg: TC; accent: string; idx: number;
  onEditTitle?: (v: string) => void;
}) {
  const headBase: React.CSSProperties = {
    fontSize: cfg.secSize, fontWeight: 700,
    letterSpacing: "0.07em", textTransform: "uppercase", lineHeight: 1.2,
  };

  // Title node: editable IEF if callback provided, plain text otherwise
  const TitleEl = ({ color, extraStyle = {} }: { color: string; extraStyle?: React.CSSProperties }) =>
    onEditTitle ? (
      <F
        value={title}
        onChange={onEditTitle}
        style={{ ...headBase, ...extraStyle, color, display: "inline-block" }}
        ariaLabel="Section heading"
      />
    ) : (
      <span style={{ ...headBase, ...extraStyle, color }}>{title}</span>
    );

  if (cfg.secVariant === "filled") {
    return (
      <div style={{ backgroundColor: accent, color: "#ffffff", fontSize: cfg.secSize, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", padding: "3px 7px", marginTop: 9, marginBottom: 5 }}>
        {onEditTitle
          ? <F value={title} onChange={onEditTitle} style={{ color: "#ffffff", fontSize: cfg.secSize, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase" }} ariaLabel="Section heading" />
          : title}
      </div>
    );
  }

  if (cfg.secVariant === "leftbar") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginTop: 9, marginBottom: 5 }}>
        <div style={{ width: cfg.secRuleW, height: 15, backgroundColor: accent, flexShrink: 0 }} />
        <TitleEl color={cfg.body} />
        <div style={{ flex: 1, height: 0.5, backgroundColor: "#e5e7eb", marginLeft: 2 }} />
      </div>
    );
  }

  if (cfg.secVariant === "numbered") {
    const num = String(idx + 1).padStart(2, "0");
    return (
      <div style={{ marginTop: 9, marginBottom: 5 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: cfg.secSize - 0.5, fontWeight: 700, color: accent, fontVariantNumeric: "tabular-nums" as const }}>{num}</span>
          <TitleEl color={cfg.body} />
        </div>
        <div style={{ height: cfg.secRuleW, backgroundColor: accent, marginTop: 2 }} />
      </div>
    );
  }

  if (cfg.secVariant === "underline") {
    return (
      <div style={{ ...headBase, color: accent, borderBottom: `${cfg.secRuleW}px solid ${accent}`, paddingBottom: 2, marginTop: 9, marginBottom: 5 }}>
        <TitleEl color={accent} />
      </div>
    );
  }

  if (cfg.secVariant === "doublerule") {
    return (
      <div style={{ marginTop: 9, marginBottom: 5 }}>
        <div style={{ height: 0.8, backgroundColor: accent, marginBottom: 1.5 }} />
        <div style={{ paddingBottom: 1.5 }}><TitleEl color={accent} /></div>
        <div style={{ height: 0.4, backgroundColor: accent }} />
      </div>
    );
  }

  // "rule" and "colorRule"
  const textColor = cfg.secVariant === "colorRule" ? accent : cfg.body;
  const ruleColor = cfg.secVariant === "colorRule" ? accent : cfg.accent;
  return (
    <div style={{ marginTop: 9, marginBottom: 5 }}>
      <div style={{ marginBottom: 1.5 }}><TitleEl color={textColor} /></div>
      <div style={{ height: cfg.secRuleW, backgroundColor: ruleColor }} />
    </div>
  );
}

// ── Header ───────────────────────────────────────────────────────────────────
function Header({ resume, cfg, accent, ctx }: { resume: ResumeData; cfg: TC; accent: string; ctx?: EditCtx }) {
  const p = resume.personal;
  const contactParts = [p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio].filter(Boolean);
  const contactStr   = contactParts.join(` ${dot} `);

  if (cfg.headerVariant === "darkband") {
    const nameS: React.CSSProperties = { fontSize: cfg.nameSize, fontWeight: 700, color: "#ffffff", letterSpacing: cfg.nameTrack, marginBottom: 4 };
    const contS: React.CSSProperties = { fontSize: cfg.smallSize, color: "#aaaaaa" };
    return (
      <div style={{ margin: "-16mm -14mm 10px -14mm", padding: "12px 14mm", backgroundColor: "#1a1a1a", lineHeight: 1.2 }}>
        {ctx ? <F value={p.name} onChange={(v) => ctx.setPersonal({ name: v })} placeholder="Your Name" style={nameS} ariaLabel="Full name" /> : <div style={nameS}>{p.name || "Your Name"}</div>}
        {ctx ? <EditableContactLine p={p} ctx={ctx} style={contS} /> : <div style={contS}>{contactStr}</div>}
      </div>
    );
  }

  if (cfg.nameAlign === "center") {
    const nameS: React.CSSProperties = { fontSize: cfg.nameSize, fontWeight: cfg.nameBold ? 700 : 400, fontStyle: cfg.nameItalic ? "italic" : "normal", color: cfg.nameColor, letterSpacing: cfg.nameTrack, marginBottom: 3 };
    const contS: React.CSSProperties = { fontSize: cfg.smallSize, color: cfg.muted, marginBottom: 4 };
    return (
      <div style={{ textAlign: "center", marginBottom: 8 }}>
        {ctx ? <F value={p.name} onChange={(v) => ctx.setPersonal({ name: v })} placeholder="Your Name" style={{ ...nameS, textAlign: "center" }} ariaLabel="Full name" /> : <div style={nameS}>{p.name || "Your Name"}</div>}
        {ctx ? <EditableContactLine p={p} ctx={ctx} style={contS} /> : <div style={contS}>{contactStr}</div>}
        {cfg.headerDoubleRule
          ? <><div style={{ height: 1.5, backgroundColor: accent, marginBottom: 1.5 }} /><div style={{ height: 0.4, backgroundColor: accent }} /></>
          : <div style={{ height: 1, backgroundColor: accent }} />}
      </div>
    );
  }

  // left-aligned
  const nameS: React.CSSProperties = { fontSize: cfg.nameSize, fontWeight: cfg.nameBold ? 700 : 400, fontStyle: cfg.nameItalic ? "italic" : "normal", color: cfg.nameColor, letterSpacing: cfg.nameTrack, marginBottom: 3, lineHeight: 1.1 };
  const contS: React.CSSProperties = { fontSize: cfg.smallSize, color: cfg.muted };
  return (
    <div style={{ marginBottom: cfg.headerBar ? 0 : 8 }}>
      {ctx ? <F value={p.name} onChange={(v) => ctx.setPersonal({ name: v })} placeholder="Your Name" style={nameS} ariaLabel="Full name" /> : <div style={nameS}>{p.name || "Your Name"}</div>}
      {ctx ? <EditableContactLine p={p} ctx={ctx} style={contS} /> : <div style={contS}>{contactStr}</div>}
      {cfg.headerBar && <div style={{ height: 1.5, backgroundColor: accent, marginTop: 5 }} />}
    </div>
  );
}

// ── Section renderers ─────────────────────────────────────────────────────────
function renderSummary(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (!resume.summary && !ctx) return null;
  const s: React.CSSProperties = { fontSize: cfg.bodySize, lineHeight: cfg.lh, color: cfg.body, marginBottom: cfg.entryGap + 2 };
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} onEditTitle={ctx ? (v) => ctx.setSectionLabel("summary", v) : undefined} />
      {ctx
        ? <RichEditableField value={resume.summary} onChange={ctx.setSummary} placeholder="Write your professional summary…" multiline style={s} ariaLabel="Summary" />
        : <p style={{ ...s, whiteSpace: "pre-wrap" }} dangerouslySetInnerHTML={{ __html: resume.summary }} />}
    </>
  );
}

function renderExperience(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (resume.experience.length === 0 && !ctx) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} onEditTitle={ctx ? (v) => ctx.setSectionLabel("experience", v) : undefined} />
      {resume.experience.map((job) => {
        const priKey    = cfg.compFirst ? "company" : "title";
        const secKey    = cfg.compFirst ? "title"   : "company";
        const priLabel  = job[priKey as keyof typeof job] as string;
        const secLabel2 = job[secKey as keyof typeof job] as string;
        const secColor  = cfg.compFirst ? cfg.muted : accent;
        return (
          <div key={job.id} style={{ marginBottom: cfg.entryGap, position: "relative" }}>
            {/* Primary label + dates */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              {ctx
                ? <F value={priLabel} onChange={(v) => ctx.updateExperience(job.id, { [priKey]: v })} style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }} ariaLabel={cfg.compFirst ? "Company" : "Job title"} />
                : <span style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>{priLabel}</span>}
              {ctx ? (
                <span style={{ display: "flex", alignItems: "center", gap: 2, fontSize: cfg.smallSize, color: cfg.muted }}>
                  <F value={job.startDate} onChange={(v) => ctx.updateExperience(job.id, { startDate: v })} placeholder="start" style={{ fontSize: cfg.smallSize, color: cfg.muted, minWidth: 36 }} ariaLabel="Start date" />
                  <span> — </span>
                  {job.current ? <span>Present</span> : <F value={job.endDate} onChange={(v) => ctx.updateExperience(job.id, { endDate: v })} placeholder="end" style={{ fontSize: cfg.smallSize, color: cfg.muted, minWidth: 36 }} ariaLabel="End date" />}
                </span>
              ) : (
                <span style={{ fontSize: cfg.smallSize, color: cfg.muted }}>
                  {job.startDate}{job.startDate ? " — " : ""}{job.current ? "Present" : job.endDate}
                </span>
              )}
            </div>
            {/* Secondary label + location */}
            {(secLabel2 || ctx) && (
              ctx ? (
                <div style={{ display: "flex", alignItems: "center", gap: 2, fontSize: cfg.bodySize - 0.5, color: secColor, fontStyle: "italic", marginBottom: 2 }}>
                  <F value={secLabel2} onChange={(v) => ctx.updateExperience(job.id, { [secKey]: v })} style={{ fontSize: cfg.bodySize - 0.5, color: secColor, fontStyle: "italic" }} ariaLabel={cfg.compFirst ? "Job title" : "Company"} />
                  <span style={{ flexShrink: 0, color: secColor }}>,</span>
                  <F value={job.location ?? ""} onChange={(v) => ctx.updateExperience(job.id, { location: v })} placeholder="city, state" style={{ fontSize: cfg.bodySize - 0.5, color: secColor, fontStyle: "italic" }} ariaLabel="Location" />
                </div>
              ) : (
                <div style={{ fontSize: cfg.bodySize - 0.5, color: secColor, fontStyle: "italic", marginBottom: 2 }}>
                  {secLabel2}{job.location ? `, ${job.location}` : ""}
                </div>
              )
            )}
            {/* Bullets */}
            {ctx ? (
              <>
                {job.bullets.map((b, i) => (
                  <EditableBullet key={`${job.id}-${i}`} text={b} index={i}
                    onChange={(v) => ctx.updateExperienceBullet(job.id, i, v)}
                    onEnter={() => { const nb = [...job.bullets]; nb.splice(i + 1, 0, ""); ctx.updateExperience(job.id, { bullets: nb }); }}
                    onDelete={() => { if (job.bullets.length <= 1) return; ctx.updateExperience(job.id, { bullets: job.bullets.filter((_, bi) => bi !== i) }); }}
                    onReorder={(from, to) => ctx.moveExperienceBullet(job.id, from, to)}
                    cfg={cfg} ariaLabel={`Bullet ${i + 1}`} />
                ))}
                <AddBulletRow onClick={() => ctx.updateExperience(job.id, { bullets: [...job.bullets, ""] })} cfg={cfg} />
                <EntryRemoveBtn onRemove={() => ctx.removeExperience(job.id)} cfg={cfg} />
              </>
            ) : (
              job.bullets.filter(Boolean).map((b, i) => (
                <div key={i} style={{ fontSize: cfg.bodySize, paddingLeft: 10, marginBottom: 1.5, lineHeight: cfg.lh, color: cfg.body }}>
                  • <span dangerouslySetInnerHTML={{ __html: b }} />
                </div>
              ))
            )}
          </div>
        );
      })}
      {ctx && <AddEntryRow label="experience" onClick={ctx.addExperience} cfg={cfg} />}
    </>
  );
}

function renderEducation(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (resume.education.length === 0 && !ctx) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} onEditTitle={ctx ? (v) => ctx.setSectionLabel("education", v) : undefined} />
      {resume.education.map((edu) => (
        <div key={edu.id} style={{ marginBottom: cfg.entryGap, position: "relative" }}>
          {/* Degree + dates */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            {ctx
              ? <F value={edu.degree} onChange={(v) => ctx.updateEducation(edu.id, { degree: v })} placeholder="Degree" style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }} ariaLabel="Degree" />
              : <span style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>{edu.degree}</span>}
            {ctx ? (
              <span style={{ display: "flex", alignItems: "center", gap: 2, fontSize: cfg.smallSize, color: cfg.muted }}>
                <F value={edu.startDate ?? ""} onChange={(v) => ctx.updateEducation(edu.id, { startDate: v })} placeholder="start" style={{ fontSize: cfg.smallSize, color: cfg.muted, minWidth: 36 }} ariaLabel="Start date" />
                <span> — </span>
                <F value={edu.endDate ?? ""} onChange={(v) => ctx.updateEducation(edu.id, { endDate: v })} placeholder="end" style={{ fontSize: cfg.smallSize, color: cfg.muted, minWidth: 36 }} ariaLabel="End date" />
              </span>
            ) : (
              <span style={{ fontSize: cfg.smallSize, color: cfg.muted }}>{edu.startDate}{edu.startDate ? " — " : ""}{edu.endDate}</span>
            )}
          </div>
          {/* Institution, location, GPA */}
          {ctx ? (
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0 2px", fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic" }}>
              <F value={edu.institution} onChange={(v) => ctx.updateEducation(edu.id, { institution: v })} placeholder="University" style={{ fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic" }} ariaLabel="Institution" />
              <span style={{ flexShrink: 0, color: accent }}>,</span>
              <F value={edu.location ?? ""} onChange={(v) => ctx.updateEducation(edu.id, { location: v })} placeholder="city" style={{ fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic" }} ariaLabel="Location" />
              <span style={{ flexShrink: 0, color: cfg.muted }}> {dot} GPA:</span>
              <F value={edu.gpa ?? ""} onChange={(v) => ctx.updateEducation(edu.id, { gpa: v })} placeholder="3.8" style={{ fontSize: cfg.bodySize - 0.5, color: cfg.muted }} ariaLabel="GPA" />
            </div>
          ) : (
            <div style={{ fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic" }}>
              {edu.institution}{edu.location ? `, ${edu.location}` : ""}
              {edu.gpa ? <span style={{ color: cfg.muted }}> {dot} GPA: {edu.gpa}</span> : null}
            </div>
          )}
          {/* Honors */}
          {ctx
            ? <F value={edu.honors ?? ""} onChange={(v) => ctx.updateEducation(edu.id, { honors: v })} placeholder="Honors, awards…" style={{ fontSize: cfg.smallSize, color: cfg.muted }} ariaLabel="Honors" />
            : edu.honors && <div style={{ fontSize: cfg.smallSize, color: cfg.muted }}>{edu.honors}</div>}
          {ctx && <EntryRemoveBtn onRemove={() => ctx.removeEducation(edu.id)} cfg={cfg} />}
        </div>
      ))}
      {ctx && <AddEntryRow label="education" onClick={ctx.addEducation} cfg={cfg} />}
    </>
  );
}

// ── Skills — each category row editable as comma-separated text ───────────────
type SkillArrayKey = "languages" | "frameworks" | "databases" | "cloud" | "tools";
const SKILL_ROWS: Array<{ label: string; key: SkillArrayKey }> = [
  { label: "Languages",      key: "languages"  },
  { label: "Frameworks",     key: "frameworks" },
  { label: "Databases",      key: "databases"  },
  { label: "Cloud & DevOps", key: "cloud"      },
  { label: "Tools",          key: "tools"      },
];

function renderSkills(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  const s = resume.skills;
  const rows = SKILL_ROWS.filter((r) => ctx ? true : s[r.key].length > 0);
  if (rows.length === 0) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} onEditTitle={ctx ? (v) => ctx.setSectionLabel("skills", v) : undefined} />
      <div style={{ fontSize: cfg.bodySize, lineHeight: cfg.lh + 0.1 }}>
        {rows.map(({ label, key }) => (
          <div key={key} style={{ marginBottom: 2, color: cfg.body, display: "flex", alignItems: "baseline", gap: 2 }}>
            <span style={{ fontWeight: 700, color: accent, flexShrink: 0 }}>{label}: </span>
            {ctx ? (
              <F
                value={s[key].join(", ")}
                onChange={(v) => ctx.setSkillCategory(key, v.split(",").map((x) => x.trim()).filter(Boolean))}
                placeholder={`add ${label.toLowerCase()}…`}
                style={{ fontSize: cfg.bodySize, color: cfg.body, flex: 1 }}
                ariaLabel={`${label} skills`}
              />
            ) : (
              <span>{s[key].join(", ")}</span>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function renderProjects(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (resume.projects.length === 0 && !ctx) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} onEditTitle={ctx ? (v) => ctx.setSectionLabel("projects", v) : undefined} />
      {resume.projects.map((proj) => (
        <div key={proj.id} style={{ marginBottom: cfg.entryGap, position: "relative" }}>
          {/* Project name + tech */}
          {ctx ? (
            <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: "0 2px" }}>
              <F value={proj.name} onChange={(v) => ctx.updateProject(proj.id, { name: v })} style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }} ariaLabel="Project name" />
              <span style={{ fontWeight: 400, fontStyle: "italic", color: cfg.muted, fontSize: cfg.bodySize - 0.5, flexShrink: 0 }}>{" "}{dot} </span>
              <F
                value={proj.tech.join(", ")}
                onChange={(v) => ctx.updateProject(proj.id, { tech: v.split(",").map((x) => x.trim()).filter(Boolean) })}
                placeholder="React, TypeScript…"
                style={{ fontWeight: 400, fontStyle: "italic", color: cfg.muted, fontSize: cfg.bodySize - 0.5 }}
                ariaLabel="Tech stack"
              />
            </div>
          ) : (
            <div style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>
              {proj.name}
              {proj.tech.length > 0 && (
                <span style={{ fontWeight: 400, fontStyle: "italic", color: cfg.muted, fontSize: cfg.bodySize - 0.5 }}>
                  {" "}{dot} {proj.tech.join(", ")}
                </span>
              )}
            </div>
          )}
          {/* Description */}
          {ctx
            ? <F value={proj.description ?? ""} onChange={(v) => ctx.updateProject(proj.id, { description: v })} placeholder="Project description…" style={{ fontSize: cfg.bodySize - 0.5, color: cfg.muted, marginBottom: 1 }} ariaLabel="Description" />
            : proj.description && <div style={{ fontSize: cfg.bodySize - 0.5, color: cfg.muted, marginBottom: 1 }}>{proj.description}</div>}
          {/* Bullets */}
          {ctx ? (
            <>
              {proj.bullets.map((b, i) => (
                <EditableBullet key={`${proj.id}-${i}`} text={b} index={i}
                  onChange={(v) => ctx.updateProjectBullet(proj.id, i, v)}
                  onEnter={() => { const nb = [...proj.bullets]; nb.splice(i + 1, 0, ""); ctx.updateProject(proj.id, { bullets: nb }); }}
                  onDelete={() => { if (proj.bullets.length <= 1) return; ctx.updateProject(proj.id, { bullets: proj.bullets.filter((_, bi) => bi !== i) }); }}
                  onReorder={(from, to) => ctx.moveProjectBullet(proj.id, from, to)}
                  cfg={cfg} ariaLabel={`Bullet ${i + 1}`} />
              ))}
              <AddBulletRow onClick={() => ctx.updateProject(proj.id, { bullets: [...proj.bullets, ""] })} cfg={cfg} />
              <EntryRemoveBtn onRemove={() => ctx.removeProject(proj.id)} cfg={cfg} />
            </>
          ) : (
            proj.bullets.filter(Boolean).map((b, i) => (
              <div key={i} style={{ fontSize: cfg.bodySize, paddingLeft: 10, marginBottom: 1.5, lineHeight: cfg.lh, color: cfg.body }}>
                • <span dangerouslySetInnerHTML={{ __html: b }} />
              </div>
            ))
          )}
        </div>
      ))}
      {ctx && <AddEntryRow label="project" onClick={ctx.addProject} cfg={cfg} />}
    </>
  );
}

function renderCertifications(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (resume.certifications.length === 0 && !ctx) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} onEditTitle={ctx ? (v) => ctx.setSectionLabel("certifications", v) : undefined} />
      {resume.certifications.map((cert) =>
        ctx ? (
          <div key={cert.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2.5, position: "relative" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 2 }}>
              <F value={cert.name} onChange={(v) => ctx.updateCertification(cert.id, { name: v })} style={{ fontWeight: 700, fontSize: cfg.bodySize, color: cfg.body }} ariaLabel="Name" />
              <span style={{ color: cfg.body, fontSize: cfg.bodySize }}> — </span>
              <F value={cert.issuer ?? ""} onChange={(v) => ctx.updateCertification(cert.id, { issuer: v })} placeholder="Issuer" style={{ fontSize: cfg.bodySize, color: cfg.body }} ariaLabel="Issuer" />
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <F value={cert.date ?? ""} onChange={(v) => ctx.updateCertification(cert.id, { date: v })} placeholder="Date" style={{ fontSize: cfg.smallSize, color: cfg.muted }} ariaLabel="Date" />
              <EntryRemoveBtn onRemove={() => ctx.removeCertification(cert.id)} cfg={cfg} />
            </span>
          </div>
        ) : (
          <div key={cert.id} style={{ display: "flex", justifyContent: "space-between", fontSize: cfg.bodySize, marginBottom: 2.5, color: cfg.body }}>
            <span><strong>{cert.name}</strong>{cert.issuer ? ` — ${cert.issuer}` : ""}</span>
            {cert.date && <span style={{ color: cfg.muted, fontSize: cfg.smallSize }}>{cert.date}</span>}
          </div>
        )
      )}
      {ctx && <AddEntryRow label="certification" onClick={ctx.addCertification} cfg={cfg} />}
    </>
  );
}

function renderAchievements(resume: ResumeData, cfg: TC, accent: string, title: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  const list = resume.achievements ?? [];
  if (list.length === 0 && !ctx) return null;
  return (
    <>
      <SectionHead title={title} cfg={cfg} accent={accent} idx={idx} onEditTitle={ctx ? (v) => ctx.setSectionLabel("achievements", v) : undefined} />
      {list.map((ach) =>
        ctx ? (
          <div key={ach.id} style={{ marginBottom: cfg.entryGap, position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 2 }}>
                <F value={ach.title} onChange={(v) => ctx.updateAchievement(ach.id, { title: v })} style={{ fontWeight: 700, fontSize: cfg.bodySize, color: cfg.body }} ariaLabel="Title" />
                <span style={{ color: cfg.body, fontSize: cfg.bodySize }}> — </span>
                <F value={ach.issuer ?? ""} onChange={(v) => ctx.updateAchievement(ach.id, { issuer: v })} placeholder="Organization" style={{ fontSize: cfg.bodySize, color: cfg.body }} ariaLabel="Issuer" />
              </span>
              <F value={ach.date ?? ""} onChange={(v) => ctx.updateAchievement(ach.id, { date: v })} placeholder="Date" style={{ fontSize: cfg.smallSize, color: cfg.muted }} ariaLabel="Date" />
            </div>
            <F value={ach.description ?? ""} onChange={(v) => ctx.updateAchievement(ach.id, { description: v })} placeholder="Description…" multiline style={{ fontSize: cfg.bodySize - 0.5, color: cfg.muted, marginTop: 1 }} ariaLabel="Description" />
            <EntryRemoveBtn onRemove={() => ctx.removeAchievement(ach.id)} cfg={cfg} />
          </div>
        ) : (
          <div key={ach.id} style={{ marginBottom: cfg.entryGap, color: cfg.body }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: cfg.bodySize }}>
              <span><strong>{ach.title}</strong>{ach.issuer ? ` — ${ach.issuer}` : ""}</span>
              {ach.date && <span style={{ color: cfg.muted, fontSize: cfg.smallSize }}>{ach.date}</span>}
            </div>
            {ach.description && <div style={{ fontSize: cfg.bodySize - 0.5, color: cfg.muted, marginTop: 1 }}>{ach.description}</div>}
          </div>
        )
      )}
      {ctx && <AddEntryRow label="achievement" onClick={ctx.addAchievement} cfg={cfg} />}
    </>
  );
}

function renderCustomSectionDirect(cs: CustomSection, cfg: TC, accent: string, idx: number, ctx?: EditCtx): JSX.Element | null {
  if (!cs.label || cs.entries.length === 0) return null;
  return (
    <>
      <SectionHead
        title={cs.label} cfg={cfg} accent={accent} idx={idx}
        onEditTitle={ctx ? (v) => ctx.updateCustomSection(cs.id, { label: v }) : undefined}
      />
      {cs.entries.map((entry, ei) => (
        <div key={entry.id} style={{ marginBottom: cfg.entryGap }}>
          {(entry.title || entry.subtitle || entry.date || ctx) && (
            ctx ? (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <F value={entry.title ?? ""} onChange={(v) => ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, title: v } : e) })} placeholder="Title" style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }} ariaLabel="Title" />
                <F value={entry.date ?? ""} onChange={(v) => ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, date: v } : e) })} placeholder="Date" style={{ fontSize: cfg.smallSize, color: cfg.muted }} ariaLabel="Date" />
              </div>
            ) : (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontWeight: 700, fontSize: cfg.entryTitleSize, color: cfg.body }}>{entry.title}</span>
                {entry.date && <span style={{ fontSize: cfg.smallSize, color: cfg.muted }}>{entry.date}</span>}
              </div>
            )
          )}
          {(entry.subtitle || ctx) && (
            ctx ? (
              <F value={entry.subtitle ?? ""} onChange={(v) => ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, subtitle: v } : e) })} placeholder="Subtitle…" style={{ fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic", marginBottom: 2 }} ariaLabel="Subtitle" />
            ) : (
              entry.subtitle && <div style={{ fontSize: cfg.bodySize - 0.5, color: accent, fontStyle: "italic", marginBottom: 2 }}>{entry.subtitle}</div>
            )
          )}
          {ctx ? (
            <>
              {entry.bullets.map((b, bi) => (
                <EditableBullet key={`${entry.id}-${bi}`} text={b} index={bi}
                  onChange={(v) => ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, bullets: e.bullets.map((bv, bii) => bii === bi ? v : bv) } : e) })}
                  onEnter={() => { const nb = [...entry.bullets]; nb.splice(bi + 1, 0, ""); ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, bullets: nb } : e) }); }}
                  onDelete={() => { if (entry.bullets.length <= 1) return; ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, bullets: e.bullets.filter((_, bii) => bii !== bi) } : e) }); }}
                  onReorder={(from, to) => {
                    const bullets = [...entry.bullets];
                    const [item] = bullets.splice(from, 1);
                    bullets.splice(to, 0, item);
                    ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, bullets } : e) });
                  }}
                  cfg={cfg} ariaLabel={`Bullet ${bi + 1}`} />
              ))}
              <AddBulletRow onClick={() => ctx.updateCustomSection(cs.id, { entries: cs.entries.map((e, i) => i === ei ? { ...e, bullets: [...e.bullets, ""] } : e) })} cfg={cfg} />
            </>
          ) : (
            entry.bullets.filter(Boolean).map((b, bi) => (
              <div key={bi} style={{ fontSize: cfg.bodySize, paddingLeft: 10, marginBottom: 1.5, lineHeight: cfg.lh, color: cfg.body }}>• {b}</div>
            ))
          )}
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

// ── Entry-level remove button (appears on hover) ──────────────────────────────
function EntryRemoveBtn({ onRemove, cfg }: { onRemove: () => void; cfg: TC }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onRemove}
      title="Remove entry"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: "absolute", top: 0, right: -16, fontSize: 11, lineHeight: 1,
        background: "none", border: "none", cursor: "pointer", padding: "1px 3px",
        color: hovered ? "#ef4444" : "#cbd5e1", transition: "color 0.1s",
        flexShrink: 0,
      }}
    >×</button>
  );
}

// ── "Add entry" row ───────────────────────────────────────────────────────────
function AddEntryRow({ label, onClick, cfg }: { label: string; onClick: () => void; cfg: TC }) {
  return (
    <div style={{ textAlign: "center", marginTop: 4 }}>
      <button
        onClick={onClick}
        tabIndex={-1}
        style={{ fontSize: cfg.smallSize, color: "#94a3b8", background: "none", border: "none", cursor: "pointer", padding: 0 }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#6366f1"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#94a3b8"; }}
      >+ add {label}</button>
    </div>
  );
}

// ── Public component ──────────────────────────────────────────────────────────
export default function ResumePreview({ resume, template, editable = false }: Props) {
  const {
    sectionOrder, styles, sectionLabels, sectionSpacing,
    setSummary, setPersonal, setSectionLabel, setSkillCategory,
    updateExperienceBullet, updateExperience, moveExperienceBullet,
    addExperience, removeExperience,
    updateEducation, addEducation, removeEducation,
    updateProjectBullet, updateProject, moveProjectBullet,
    addProject, removeProject,
    updateCertification, addCertification, removeCertification,
    updateAchievement, addAchievement, removeAchievement,
    updateCustomSection,
  } = useResumeStore();

  const ctx: EditCtx | undefined = editable ? {
    setSummary, setPersonal, setSectionLabel, setSkillCategory,
    updateExperienceBullet, updateExperience, moveExperienceBullet,
    addExperience, removeExperience,
    updateEducation, addEducation, removeEducation,
    updateProjectBullet, updateProject, moveProjectBullet,
    addProject, removeProject,
    updateCertification, addCertification, removeCertification,
    updateAchievement, addAchievement, removeAchievement,
    updateCustomSection,
  } : undefined;

  const cfg            = CFG[template] ?? CFG.minimal;
  const effectiveOrder = sectionOrder.length > 0 ? sectionOrder : [...DEFAULT_SECTION_ORDER];

  return (
    <div
      style={{
        width: "210mm", minHeight: "297mm",
        background: "white", padding: "16mm 14mm",
        boxShadow: "0 4px 32px rgba(0,0,0,0.12)",
        borderRadius: 4, position: "relative",
        boxSizing: "border-box",
        fontFamily: cfg.font, lineHeight: cfg.lh, color: cfg.body,
      }}
      className="resume-preview"
    >
      <Header resume={resume} cfg={cfg} accent={cfg.accent} ctx={ctx} />

      {effectiveOrder.map((key, idx) => {
        const renderer     = SECTION_RENDERERS[key];
        const sStyle       = styles[key as keyof ResumeStyles] as SectionStyle | undefined;
        const effectiveAcc = sStyle?.headingColor ?? cfg.accent;
        const label        = secLabel(template, key, sectionLabels);
        const content      = renderer ? renderer(resume, cfg, effectiveAcc, label, idx, ctx) : null;
        if (!content) return null;
        const extraSpacing = sectionSpacing[key] ?? 0;
        return (
          <div key={key} style={{ ...sectionWrapStyle(sStyle), marginBottom: extraSpacing > 0 ? extraSpacing : undefined }}>
            {content}
          </div>
        );
      })}

      {/* Custom sections */}
      {(resume.customSections ?? []).map((cs, idx) => {
        const content = renderCustomSectionDirect(cs, cfg, cfg.accent, effectiveOrder.length + idx, ctx);
        if (!content) return null;
        return <div key={cs.id}>{content}</div>;
      })}
    </div>
  );
}
