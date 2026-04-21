"use client";
import { useResumeStore } from "@/store/resumeStore";
import { ResumeData, TemplateId, SectionStyle, ResumeStyles, DEFAULT_SECTION_ORDER } from "@/types/resume";

interface Props {
  resume: ResumeData;
  template: TemplateId;
}

// ── Shared helpers ──────────────────────────────────────────────────────────
const dot = "·";

const FONT_FAMILY_MAP: Record<NonNullable<SectionStyle["fontFamily"]>, string> = {
  sans:      "'Helvetica Neue', Arial, sans-serif",
  serif:     "'Times New Roman', Georgia, serif",
  mono:      "'Courier New', Courier, monospace",
  condensed: "'Arial Narrow', 'Liberation Sans Narrow', sans-serif",
};

function sectionWrapStyle(style?: SectionStyle): React.CSSProperties {
  const css: React.CSSProperties = {};
  if (style?.scale && style.scale !== 1) css.zoom = style.scale;
  if (style?.fontFamily) css.fontFamily = FONT_FAMILY_MAP[style.fontFamily];
  return css;
}

function Section({ title, accent }: { title: string; accent?: string }) {
  return (
    <div style={{ marginBottom: 2 }}>
      <div
        style={{
          fontSize: 9.5, fontWeight: 700, letterSpacing: "0.08em",
          textTransform: "uppercase", color: accent || "#111",
          paddingBottom: 2, borderBottom: `1.5px solid ${accent || "#111"}`,
          marginBottom: 5,
        }}
      >
        {title}
      </div>
    </div>
  );
}

function ContactLine({ resume }: { resume: ResumeData }) {
  const p = resume.personal;
  const parts = [p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio].filter(Boolean);
  return (
    <div style={{ fontSize: 7.5, color: "#555", marginBottom: 6 }}>
      {parts.join(` ${dot} `)}
    </div>
  );
}

// ── Per-section render functions ─────────────────────────────────────────────

function renderSummary(resume: ResumeData, accent: string, titleLabel: string) {
  if (!resume.summary) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      <p style={{ fontSize: 8.5, marginBottom: 8, lineHeight: 1.5 }}>{resume.summary}</p>
    </>
  );
}

function renderExperience(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.experience.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.experience.map((job) => (
        <div key={job.id} style={{ marginBottom: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, fontSize: 8.5 }}>{job.title}</span>
            <span style={{ fontSize: 7.5, color: "#666" }}>
              {job.startDate} — {job.current ? "Present" : job.endDate}
            </span>
          </div>
          <div style={{ fontSize: 8, color: "#444", fontStyle: "italic", marginBottom: 2 }}>
            {job.company}{job.location ? `, ${job.location}` : ""}
          </div>
          {job.bullets.filter(Boolean).map((b, i) => (
            <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
          ))}
        </div>
      ))}
    </>
  );
}

function renderExperienceModern(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.experience.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.experience.map((job) => (
        <div key={job.id} style={{ marginBottom: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, fontSize: 9 }}>{job.title}</span>
            <span style={{ fontSize: 7.5, color: "#777" }}>
              {job.startDate} — {job.current ? "Present" : job.endDate}
            </span>
          </div>
          <div style={{ fontSize: 8, color: accent, fontStyle: "italic", marginBottom: 2 }}>
            {job.company}{job.location ? ` · ${job.location}` : ""}
          </div>
          {job.bullets.filter(Boolean).map((b, i) => (
            <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
          ))}
        </div>
      ))}
    </>
  );
}

function renderExperienceClassic(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.experience.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.experience.map((job) => (
        <div key={job.id} style={{ marginBottom: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, fontSize: 9 }}>{job.company}</span>
            <span style={{ fontSize: 7.5, color: "#666" }}>
              {job.startDate} — {job.current ? "Present" : job.endDate}
            </span>
          </div>
          <div style={{ fontSize: 8, fontStyle: "italic", color: "#555", marginBottom: 2 }}>
            {job.title}{job.location ? ` · ${job.location}` : ""}
          </div>
          {job.bullets.filter(Boolean).map((b, i) => (
            <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
          ))}
        </div>
      ))}
    </>
  );
}

function renderEducation(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.education.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.education.map((edu) => (
        <div key={edu.id} style={{ marginBottom: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, fontSize: 8.5 }}>{edu.degree}</span>
            <span style={{ fontSize: 7.5, color: "#666" }}>
              {edu.startDate} — {edu.endDate}
            </span>
          </div>
          <div style={{ fontSize: 8, color: "#444", fontStyle: "italic" }}>
            {edu.institution}{edu.location ? `, ${edu.location}` : ""}
            {edu.gpa ? ` ${dot} GPA: ${edu.gpa}` : ""}
          </div>
          {edu.honors && <div style={{ fontSize: 7.5, color: "#666" }}>{edu.honors}</div>}
        </div>
      ))}
    </>
  );
}

function renderEducationModern(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.education.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.education.map((edu) => (
        <div key={edu.id} style={{ marginBottom: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, fontSize: 9 }}>{edu.degree}</span>
            <span style={{ fontSize: 7.5, color: "#777" }}>
              {edu.startDate} — {edu.endDate}
            </span>
          </div>
          <div style={{ fontSize: 8, color: accent, fontStyle: "italic" }}>
            {edu.institution}{edu.location ? ` · ${edu.location}` : ""}
            {edu.gpa ? <span style={{ color: "#555" }}> {dot} GPA: {edu.gpa}</span> : null}
          </div>
          {edu.honors && <div style={{ fontSize: 7.5, color: "#666" }}>{edu.honors}</div>}
        </div>
      ))}
    </>
  );
}

function renderEducationClassic(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.education.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.education.map((edu) => (
        <div key={edu.id} style={{ marginBottom: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 700, fontSize: 9 }}>{edu.institution}</span>
            <span style={{ fontSize: 7.5, color: "#666" }}>
              {edu.startDate} — {edu.endDate}
            </span>
          </div>
          <div style={{ fontSize: 8, fontStyle: "italic", color: "#555" }}>
            {edu.degree}{edu.gpa ? ` · GPA: ${edu.gpa}` : ""}
          </div>
          {edu.honors && <div style={{ fontSize: 7.5, color: "#666" }}>{edu.honors}</div>}
        </div>
      ))}
    </>
  );
}

function renderSkills(resume: ResumeData, accent: string, titleLabel: string, bold: (s: string) => JSX.Element) {
  const s = resume.skills;
  const hasSkills = s.languages.length > 0 || s.frameworks.length > 0 ||
    s.databases.length > 0 || s.cloud.length > 0 || s.tools.length > 0;
  if (!hasSkills) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      <div style={{ fontSize: 8, lineHeight: 1.9 }}>
        {s.languages.length > 0  && <div>{bold("Languages:")} {s.languages.join(", ")}</div>}
        {s.frameworks.length > 0 && <div>{bold("Frameworks:")} {s.frameworks.join(", ")}</div>}
        {s.databases.length > 0  && <div>{bold("Databases:")} {s.databases.join(", ")}</div>}
        {s.cloud.length > 0      && <div>{bold("Cloud & DevOps:")} {s.cloud.join(", ")}</div>}
        {s.tools.length > 0      && <div>{bold("Tools:")} {s.tools.join(", ")}</div>}
      </div>
    </>
  );
}

function renderProjects(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.projects.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.projects.map((proj) => (
        <div key={proj.id} style={{ marginBottom: 6 }}>
          <div style={{ fontWeight: 700, fontSize: 8.5 }}>
            {proj.name}
            {proj.tech.length > 0 && (
              <span style={{ fontWeight: 400, fontStyle: "italic", color: "#555" }}>
                {" "}| {proj.tech.join(", ")}
              </span>
            )}
          </div>
          {proj.description && (
            <div style={{ fontSize: 8, color: "#444" }}>{proj.description}</div>
          )}
          {proj.bullets.filter(Boolean).map((b, i) => (
            <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
          ))}
        </div>
      ))}
    </>
  );
}

function renderProjectsModern(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.projects.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.projects.map((proj) => (
        <div key={proj.id} style={{ marginBottom: 6 }}>
          <div style={{ fontWeight: 700, fontSize: 9 }}>
            {proj.name}
            {proj.tech.length > 0 && (
              <span style={{ fontWeight: 400, color: "#777", fontSize: 8 }}>
                {" "}| {proj.tech.join(", ")}
              </span>
            )}
          </div>
          {proj.description && (
            <div style={{ fontSize: 8, color: "#555" }}>{proj.description}</div>
          )}
          {proj.bullets.filter(Boolean).map((b, i) => (
            <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
          ))}
        </div>
      ))}
    </>
  );
}

function renderProjectsClassic(resume: ResumeData, accent: string, titleLabel: string) {
  if (resume.projects.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.projects.map((proj) => (
        <div key={proj.id} style={{ marginBottom: 6 }}>
          <div style={{ fontWeight: 700, fontSize: 9 }}>
            {proj.name}
            {proj.tech.length > 0 && (
              <span style={{ fontWeight: 400, fontStyle: "italic" }}>
                {" "} — {proj.tech.join(", ")}
              </span>
            )}
          </div>
          {proj.description && (
            <div style={{ fontSize: 8, color: "#555" }}>{proj.description}</div>
          )}
          {proj.bullets.filter(Boolean).map((b, i) => (
            <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
          ))}
        </div>
      ))}
    </>
  );
}

function renderCertifications(resume: ResumeData, accent: string, titleLabel: string, modern: boolean) {
  if (resume.certifications.length === 0) return null;
  return (
    <>
      <Section title={titleLabel} accent={accent} />
      {resume.certifications.map((cert) =>
        modern ? (
          <div key={cert.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 8, marginBottom: 2 }}>
            <strong>{cert.name}</strong>
            <span style={{ color: "#777" }}>{cert.issuer}{cert.date ? ` · ${cert.date}` : ""}</span>
          </div>
        ) : (
          <div key={cert.id} style={{ fontSize: 8, marginBottom: 2 }}>
            <strong>{cert.name}</strong> — {cert.issuer}{cert.date ? ` (${cert.date})` : ""}
          </div>
        )
      )}
    </>
  );
}

// ── Section dispatcher per template ──────────────────────────────────────────

type Renderer = (resume: ResumeData, accent: string, style?: SectionStyle) => JSX.Element | null;

function makeRenderers(template: TemplateId): Record<string, Renderer> {
  if (template === "minimal") {
    return {
      summary:        (r, a) => renderSummary(r, a, "Summary"),
      experience:     (r, a) => renderExperience(r, a, "Experience"),
      education:      (r, a) => renderEducation(r, a, "Education"),
      skills:         (r, a) => renderSkills(r, a, "Skills", (s) => <strong>{s}</strong>),
      projects:       (r, a) => renderProjects(r, a, "Projects"),
      certifications: (r, a) => renderCertifications(r, a, "Certifications", false),
    };
  }
  if (template === "modern") {
    return {
      summary:        (r, a) => renderSummary(r, a, "Summary"),
      experience:     (r, a) => renderExperienceModern(r, a, "Experience"),
      education:      (r, a) => renderEducationModern(r, a, "Education"),
      skills:         (r, a) =>
        renderSkills(r, a, "Skills", (s) => (
          <span style={{ color: a, fontWeight: 700 }}>{s} </span>
        )),
      projects:       (r, a) => renderProjectsModern(r, a, "Projects"),
      certifications: (r, a) => renderCertifications(r, a, "Certifications", true),
    };
  }
  // classic
  return {
    summary:        (r, a) => renderSummary(r, a, "Professional Summary"),
    experience:     (r, a) => renderExperienceClassic(r, a, "Professional Experience"),
    education:      (r, a) => renderEducationClassic(r, a, "Education"),
    skills:         (r, a) => renderSkills(r, a, "Technical Skills", (s) => <strong>{s}{"   "}</strong>),
    projects:       (r, a) => renderProjectsClassic(r, a, "Projects"),
    certifications: (r, a) => renderCertifications(r, a, "Certifications & Achievements", false),
  };
}

// ── Template roots ────────────────────────────────────────────────────────────

function MinimalResume({
  resume,
  sectionOrder,
  styles,
}: {
  resume: ResumeData;
  sectionOrder: string[];
  styles: ResumeStyles;
}) {
  const p = resume.personal;
  const renderers = makeRenderers("minimal");

  return (
    <div style={{ fontFamily: "'Times New Roman', serif", fontSize: 9, lineHeight: 1.45, color: "#111" }}>
      <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>{p.name || "Your Name"}</div>
      <ContactLine resume={resume} />

      {sectionOrder.map((key) => {
        const fn = renderers[key];
        if (!fn) return null;
        const sStyle = styles[key as keyof ResumeStyles];
        const effectiveAccent = sStyle?.headingColor ?? "#111";
        const content = fn(resume, effectiveAccent, sStyle);
        if (!content) return null;
        return (
          <div key={key} style={sectionWrapStyle(sStyle)}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

function ModernResume({
  resume,
  sectionOrder,
  styles,
}: {
  resume: ResumeData;
  sectionOrder: string[];
  styles: ResumeStyles;
}) {
  const p = resume.personal;
  const defaultAccent = "#4f46e5";
  const renderers = makeRenderers("modern");

  return (
    <div style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, lineHeight: 1.45, color: "#111" }}>
      <div style={{ fontSize: 19, fontWeight: 700, color: defaultAccent, marginBottom: 2 }}>
        {p.name || "Your Name"}
      </div>
      <ContactLine resume={resume} />
      <div style={{ height: 1.5, background: defaultAccent, marginBottom: 8 }} />

      {sectionOrder.map((key) => {
        const fn = renderers[key];
        if (!fn) return null;
        const sStyle = styles[key as keyof ResumeStyles];
        const effectiveAccent = sStyle?.headingColor ?? defaultAccent;
        const content = fn(resume, effectiveAccent, sStyle);
        if (!content) return null;
        return (
          <div key={key} style={sectionWrapStyle(sStyle)}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

function ClassicResume({
  resume,
  sectionOrder,
  styles,
}: {
  resume: ResumeData;
  sectionOrder: string[];
  styles: ResumeStyles;
}) {
  const p = resume.personal;
  const defaultAccent = "#1e293b";
  const renderers = makeRenderers("classic");

  return (
    <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 9, lineHeight: 1.5, color: "#222" }}>
      <div style={{ textAlign: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}>
          {p.name || "Your Name"}
        </div>
        <ContactLine resume={resume} />
        <div style={{ height: 1.5, background: defaultAccent, margin: "4px 0" }} />
      </div>

      {sectionOrder.map((key) => {
        const fn = renderers[key];
        if (!fn) return null;
        const sStyle = styles[key as keyof ResumeStyles];
        const effectiveAccent = sStyle?.headingColor ?? defaultAccent;
        const content = fn(resume, effectiveAccent, sStyle);
        if (!content) return null;
        return (
          <div key={key} style={sectionWrapStyle(sStyle)}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

// ── Public component ──────────────────────────────────────────────────────────

export default function ResumePreview({ resume, template }: Props) {
  const { sectionOrder, styles } = useResumeStore();

  const effectiveOrder =
    sectionOrder.length > 0 ? sectionOrder : [...DEFAULT_SECTION_ORDER];

  const props = { resume, sectionOrder: effectiveOrder, styles };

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
      }}
      className="resume-preview"
    >
      {template === "minimal" && <MinimalResume {...props} />}
      {template === "modern"  && <ModernResume  {...props} />}
      {template === "classic" && <ClassicResume {...props} />}
    </div>
  );
}
