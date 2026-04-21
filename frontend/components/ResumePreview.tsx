"use client";
import { ResumeData, TemplateId } from "@/types/resume";

interface Props {
  resume: ResumeData;
  template: TemplateId;
}

// ── Shared helpers ──
const dot = "·";

function Section({ title, accent }: { title: string; accent?: string }) {
  return (
    <div style={{ marginBottom: 2 }}>
      <div style={{
        fontSize: 9.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase",
        color: accent || "#111", paddingBottom: 2,
        borderBottom: `1.5px solid ${accent || "#111"}`,
        marginBottom: 5,
      }}>
        {title}
      </div>
    </div>
  );
}

function ContactLine({ resume }: { resume: ResumeData }) {
  const p = resume.personal;
  const parts = [p.email, p.phone, p.location, p.linkedin, p.github, p.portfolio].filter(Boolean);
  return <div style={{ fontSize: 7.5, color: "#555", marginBottom: 6 }}>{parts.join(` ${dot} `)}</div>;
}

// ── Minimal template ──
function MinimalResume({ resume }: { resume: ResumeData }) {
  const p = resume.personal;
  return (
    <div style={{ fontFamily: "'Times New Roman', serif", fontSize: 9, lineHeight: 1.45, color: "#111" }}>
      <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>{p.name || "Your Name"}</div>
      <ContactLine resume={resume} />

      {resume.summary && (
        <><Section title="Summary" /><p style={{ fontSize: 8.5, marginBottom: 8, lineHeight: 1.5 }}>{resume.summary}</p></>
      )}

      {resume.experience.length > 0 && (
        <><Section title="Experience" />
        {resume.experience.map((job) => (
          <div key={job.id} style={{ marginBottom: 7 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 8.5 }}>{job.title}</span>
              <span style={{ fontSize: 7.5, color: "#666" }}>{job.startDate} — {job.current ? "Present" : job.endDate}</span>
            </div>
            <div style={{ fontSize: 8, color: "#444", fontStyle: "italic", marginBottom: 2 }}>
              {job.company}{job.location ? `, ${job.location}` : ""}
            </div>
            {job.bullets.filter(Boolean).map((b, i) => (
              <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
            ))}
          </div>
        ))}</>
      )}

      {resume.education.length > 0 && (
        <><Section title="Education" />
        {resume.education.map((edu) => (
          <div key={edu.id} style={{ marginBottom: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 8.5 }}>{edu.degree}</span>
              <span style={{ fontSize: 7.5, color: "#666" }}>{edu.startDate} — {edu.endDate}</span>
            </div>
            <div style={{ fontSize: 8, color: "#444", fontStyle: "italic" }}>
              {edu.institution}{edu.location ? `, ${edu.location}` : ""}
              {edu.gpa ? ` ${dot} GPA: ${edu.gpa}` : ""}
            </div>
            {edu.honors && <div style={{ fontSize: 7.5, color: "#666" }}>{edu.honors}</div>}
          </div>
        ))}</>
      )}

      {(resume.skills.languages.length > 0 || resume.skills.frameworks.length > 0) && (
        <><Section title="Skills" />
        <div style={{ fontSize: 8, lineHeight: 1.8 }}>
          {resume.skills.languages.length > 0 && <div><strong>Languages:</strong> {resume.skills.languages.join(", ")}</div>}
          {resume.skills.frameworks.length > 0 && <div><strong>Frameworks:</strong> {resume.skills.frameworks.join(", ")}</div>}
          {resume.skills.databases.length > 0 && <div><strong>Databases:</strong> {resume.skills.databases.join(", ")}</div>}
          {resume.skills.cloud.length > 0 && <div><strong>Cloud & DevOps:</strong> {resume.skills.cloud.join(", ")}</div>}
          {resume.skills.tools.length > 0 && <div><strong>Tools:</strong> {resume.skills.tools.join(", ")}</div>}
        </div></>
      )}

      {resume.projects.length > 0 && (
        <><Section title="Projects" />
        {resume.projects.map((proj) => (
          <div key={proj.id} style={{ marginBottom: 6 }}>
            <div style={{ fontWeight: 700, fontSize: 8.5 }}>
              {proj.name}
              {proj.tech.length > 0 && <span style={{ fontWeight: 400, fontStyle: "italic", color: "#555" }}> | {proj.tech.join(", ")}</span>}
            </div>
            {proj.description && <div style={{ fontSize: 8, color: "#444" }}>{proj.description}</div>}
            {proj.bullets.filter(Boolean).map((b, i) => (
              <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
            ))}
          </div>
        ))}</>
      )}

      {resume.certifications.length > 0 && (
        <><Section title="Certifications" />
        {resume.certifications.map((cert) => (
          <div key={cert.id} style={{ fontSize: 8, marginBottom: 2 }}>
            <strong>{cert.name}</strong> — {cert.issuer}{cert.date ? ` (${cert.date})` : ""}
          </div>
        ))}</>
      )}
    </div>
  );
}

// ── Modern template ──
function ModernResume({ resume }: { resume: ResumeData }) {
  const p = resume.personal;
  const accent = "#4f46e5";
  return (
    <div style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", fontSize: 9, lineHeight: 1.45, color: "#111" }}>
      <div style={{ fontSize: 19, fontWeight: 700, color: accent, marginBottom: 2 }}>{p.name || "Your Name"}</div>
      <ContactLine resume={resume} />
      <div style={{ height: 1.5, background: accent, marginBottom: 8 }} />

      {resume.summary && (
        <><Section title="Summary" accent={accent} />
        <p style={{ fontSize: 8.5, marginBottom: 8, lineHeight: 1.5 }}>{resume.summary}</p></>
      )}

      {resume.experience.length > 0 && (
        <><Section title="Experience" accent={accent} />
        {resume.experience.map((job) => (
          <div key={job.id} style={{ marginBottom: 7 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 9 }}>{job.title}</span>
              <span style={{ fontSize: 7.5, color: "#777" }}>{job.startDate} — {job.current ? "Present" : job.endDate}</span>
            </div>
            <div style={{ fontSize: 8, color: accent, fontStyle: "italic", marginBottom: 2 }}>
              {job.company}{job.location ? ` · ${job.location}` : ""}
            </div>
            {job.bullets.filter(Boolean).map((b, i) => (
              <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
            ))}
          </div>
        ))}</>
      )}

      {resume.education.length > 0 && (
        <><Section title="Education" accent={accent} />
        {resume.education.map((edu) => (
          <div key={edu.id} style={{ marginBottom: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 9 }}>{edu.degree}</span>
              <span style={{ fontSize: 7.5, color: "#777" }}>{edu.startDate} — {edu.endDate}</span>
            </div>
            <div style={{ fontSize: 8, color: accent, fontStyle: "italic" }}>
              {edu.institution}{edu.location ? ` · ${edu.location}` : ""}
              {edu.gpa ? <span style={{ color: "#555" }}> {dot} GPA: {edu.gpa}</span> : null}
            </div>
            {edu.honors && <div style={{ fontSize: 7.5, color: "#666" }}>{edu.honors}</div>}
          </div>
        ))}</>
      )}

      {(resume.skills.languages.length > 0 || resume.skills.frameworks.length > 0) && (
        <><Section title="Skills" accent={accent} />
        <div style={{ fontSize: 8, lineHeight: 2 }}>
          {resume.skills.languages.length > 0 && <div><span style={{ color: accent, fontWeight: 700 }}>Languages: </span>{resume.skills.languages.join(", ")}</div>}
          {resume.skills.frameworks.length > 0 && <div><span style={{ color: accent, fontWeight: 700 }}>Frameworks: </span>{resume.skills.frameworks.join(", ")}</div>}
          {resume.skills.databases.length > 0 && <div><span style={{ color: accent, fontWeight: 700 }}>Databases: </span>{resume.skills.databases.join(", ")}</div>}
          {resume.skills.cloud.length > 0 && <div><span style={{ color: accent, fontWeight: 700 }}>Cloud & DevOps: </span>{resume.skills.cloud.join(", ")}</div>}
          {resume.skills.tools.length > 0 && <div><span style={{ color: accent, fontWeight: 700 }}>Tools: </span>{resume.skills.tools.join(", ")}</div>}
        </div></>
      )}

      {resume.projects.length > 0 && (
        <><Section title="Projects" accent={accent} />
        {resume.projects.map((proj) => (
          <div key={proj.id} style={{ marginBottom: 6 }}>
            <div style={{ fontWeight: 700, fontSize: 9 }}>
              {proj.name}
              {proj.tech.length > 0 && <span style={{ fontWeight: 400, color: "#777", fontSize: 8 }}> | {proj.tech.join(", ")}</span>}
            </div>
            {proj.description && <div style={{ fontSize: 8, color: "#555" }}>{proj.description}</div>}
            {proj.bullets.filter(Boolean).map((b, i) => (
              <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
            ))}
          </div>
        ))}</>
      )}

      {resume.certifications.length > 0 && (
        <><Section title="Certifications" accent={accent} />
        {resume.certifications.map((cert) => (
          <div key={cert.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 8, marginBottom: 2 }}>
            <strong>{cert.name}</strong>
            <span style={{ color: "#777" }}>{cert.issuer}{cert.date ? ` · ${cert.date}` : ""}</span>
          </div>
        ))}</>
      )}
    </div>
  );
}

// ── Classic template ──
function ClassicResume({ resume }: { resume: ResumeData }) {
  const p = resume.personal;
  const accent = "#1e293b";
  return (
    <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 9, lineHeight: 1.5, color: "#222" }}>
      <div style={{ textAlign: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}>{p.name || "Your Name"}</div>
        <ContactLine resume={resume} />
        <div style={{ height: 1.5, background: accent, margin: "4px 0" }} />
      </div>

      {resume.summary && (
        <><Section title="Professional Summary" accent={accent} />
        <p style={{ fontSize: 8.5, marginBottom: 8, lineHeight: 1.5 }}>{resume.summary}</p></>
      )}

      {resume.experience.length > 0 && (
        <><Section title="Professional Experience" accent={accent} />
        {resume.experience.map((job) => (
          <div key={job.id} style={{ marginBottom: 7 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 9 }}>{job.company}</span>
              <span style={{ fontSize: 7.5, color: "#666" }}>{job.startDate} — {job.current ? "Present" : job.endDate}</span>
            </div>
            <div style={{ fontSize: 8, fontStyle: "italic", color: "#555", marginBottom: 2 }}>
              {job.title}{job.location ? ` · ${job.location}` : ""}
            </div>
            {job.bullets.filter(Boolean).map((b, i) => (
              <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
            ))}
          </div>
        ))}</>
      )}

      {resume.education.length > 0 && (
        <><Section title="Education" accent={accent} />
        {resume.education.map((edu) => (
          <div key={edu.id} style={{ marginBottom: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, fontSize: 9 }}>{edu.institution}</span>
              <span style={{ fontSize: 7.5, color: "#666" }}>{edu.startDate} — {edu.endDate}</span>
            </div>
            <div style={{ fontSize: 8, fontStyle: "italic", color: "#555" }}>
              {edu.degree}{edu.gpa ? ` · GPA: ${edu.gpa}` : ""}
            </div>
            {edu.honors && <div style={{ fontSize: 7.5, color: "#666" }}>{edu.honors}</div>}
          </div>
        ))}</>
      )}

      {(resume.skills.languages.length > 0 || resume.skills.frameworks.length > 0) && (
        <><Section title="Technical Skills" accent={accent} />
        <div style={{ fontSize: 8, lineHeight: 1.9 }}>
          {resume.skills.languages.length > 0 && <div><strong>Languages</strong>{"   "}{resume.skills.languages.join(", ")}</div>}
          {resume.skills.frameworks.length > 0 && <div><strong>Frameworks</strong>{"  "}{resume.skills.frameworks.join(", ")}</div>}
          {resume.skills.databases.length > 0 && <div><strong>Databases</strong>{"   "}{resume.skills.databases.join(", ")}</div>}
          {resume.skills.cloud.length > 0 && <div><strong>Cloud & DevOps</strong>{"  "}{resume.skills.cloud.join(", ")}</div>}
          {resume.skills.tools.length > 0 && <div><strong>Tools</strong>{"       "}{resume.skills.tools.join(", ")}</div>}
        </div></>
      )}

      {resume.projects.length > 0 && (
        <><Section title="Projects" accent={accent} />
        {resume.projects.map((proj) => (
          <div key={proj.id} style={{ marginBottom: 6 }}>
            <div style={{ fontWeight: 700, fontSize: 9 }}>
              {proj.name}
              {proj.tech.length > 0 && <span style={{ fontWeight: 400, fontStyle: "italic" }}> — {proj.tech.join(", ")}</span>}
            </div>
            {proj.description && <div style={{ fontSize: 8, color: "#555" }}>{proj.description}</div>}
            {proj.bullets.filter(Boolean).map((b, i) => (
              <div key={i} style={{ fontSize: 8, paddingLeft: 10, marginBottom: 1.5 }}>• {b}</div>
            ))}
          </div>
        ))}</>
      )}

      {resume.certifications.length > 0 && (
        <><Section title="Certifications & Achievements" accent={accent} />
        {resume.certifications.map((cert) => (
          <div key={cert.id} style={{ fontSize: 8, marginBottom: 2 }}>
            <strong>{cert.name}</strong> — {cert.issuer}{cert.date ? ` (${cert.date})` : ""}
          </div>
        ))}</>
      )}
    </div>
  );
}

const TEMPLATE_MAP = {
  minimal: MinimalResume,
  modern:  ModernResume,
  classic: ClassicResume,
};

export default function ResumePreview({ resume, template }: Props) {
  const Resume = TEMPLATE_MAP[template];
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
      <Resume resume={resume} />
    </div>
  );
}
