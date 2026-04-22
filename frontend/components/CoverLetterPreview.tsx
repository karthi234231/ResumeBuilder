import type { CoverLetterData } from "@/lib/coverLetterStore";

interface Props {
  letter: CoverLetterData;
}

export default function CoverLetterPreview({ letter }: Props) {
  const accent = letter.accentColor || "#4F46E5";
  const font = letter.fontFamily || "Inter";

  const recipientLine = letter.recipientName
    ? `${letter.salutation} ${letter.recipientName},`
    : letter.recipientTitle
    ? `${letter.salutation} ${letter.recipientTitle},`
    : `${letter.salutation} Hiring Manager,`;

  const baseStyle: React.CSSProperties = {
    width: "794px",
    minHeight: "1123px",
    backgroundColor: "#ffffff",
    fontFamily: `'${font}', sans-serif`,
    fontSize: "13px",
    lineHeight: "1.65",
    color: "#1e293b",
    position: "relative",
    boxSizing: "border-box",
  };

  if (letter.template === "modern") {
    return (
      <div style={baseStyle}>
        <div style={{ height: "6px", backgroundColor: accent, width: "100%" }} />
        <div style={{ padding: "52px 64px 48px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "48px" }}>
            <div>
              <h1 style={{ fontSize: "26px", fontWeight: 700, color: "#0f172a", margin: 0, letterSpacing: "-0.5px" }}>
                {letter.senderName || "Your Name"}
              </h1>
              <div style={{ display: "flex", gap: "16px", marginTop: "6px", fontSize: "12px", color: "#64748b" }}>
                {letter.senderEmail && <span>{letter.senderEmail}</span>}
                {letter.senderPhone && <span>{letter.senderPhone}</span>}
                {letter.senderLocation && <span>{letter.senderLocation}</span>}
              </div>
            </div>
            <div style={{ textAlign: "right", fontSize: "12px", color: "#64748b" }}>{letter.date}</div>
          </div>

          <div style={{ marginBottom: "36px", fontSize: "13px", color: "#334155" }}>
            {letter.recipientName && <div style={{ fontWeight: 600 }}>{letter.recipientName}</div>}
            {letter.recipientTitle && <div>{letter.recipientTitle}</div>}
            {letter.companyName && <div style={{ fontWeight: 600, color: "#1e293b" }}>{letter.companyName}</div>}
            {letter.companyLocation && <div>{letter.companyLocation}</div>}
          </div>

          {letter.jobTitle && (
            <div style={{ marginBottom: "28px" }}>
              <span style={{ fontWeight: 600, color: "#475569" }}>Re: </span>
              <span style={{ color: accent, fontWeight: 600 }}>{letter.jobTitle}</span>
              <span style={{ color: "#475569" }}> Position</span>
            </div>
          )}

          <p style={{ marginBottom: "20px", fontWeight: 500 }}>{recipientLine}</p>

          {letter.openingParagraph ? (
            <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.openingParagraph}</p>
          ) : (
            <p style={{ marginBottom: "18px", color: "#94a3b8", fontStyle: "italic" }}>
              Your opening paragraph will appear here. Start by expressing your enthusiasm for the role and company.
            </p>
          )}
          {letter.bodyParagraph1 && (
            <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.bodyParagraph1}</p>
          )}
          {letter.bodyParagraph2 && (
            <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.bodyParagraph2}</p>
          )}
          {letter.closingParagraph && (
            <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.closingParagraph}</p>
          )}

          <div style={{ marginTop: "36px" }}>
            <p style={{ marginBottom: "48px", color: "#334155" }}>{letter.signOff || "Sincerely"},</p>
            <div style={{ borderTop: `2px solid ${accent}`, width: "160px", marginBottom: "8px" }} />
            <p style={{ fontWeight: 700, color: "#0f172a", fontSize: "14px" }}>
              {letter.senderName || "Your Name"}
            </p>
          </div>
        </div>
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "4px", backgroundColor: accent, opacity: 0.3 }} />
      </div>
    );
  }

  if (letter.template === "classic") {
    return (
      <div style={baseStyle}>
        <div style={{ padding: "72px 80px 64px" }}>
          <div style={{ textAlign: "center", borderBottom: `2px solid ${accent}`, paddingBottom: "28px", marginBottom: "36px" }}>
            <h1 style={{ fontSize: "28px", fontWeight: 700, color: "#0f172a", margin: 0 }}>
              {letter.senderName || "Your Name"}
            </h1>
            <div style={{ display: "flex", justifyContent: "center", gap: "20px", marginTop: "8px", fontSize: "12px", color: "#64748b" }}>
              {letter.senderEmail && <span>{letter.senderEmail}</span>}
              {letter.senderPhone && <span>{letter.senderPhone}</span>}
              {letter.senderLocation && <span>{letter.senderLocation}</span>}
            </div>
          </div>
          <div style={{ textAlign: "right", marginBottom: "28px", fontSize: "12px", color: "#64748b" }}>{letter.date}</div>
          <div style={{ marginBottom: "28px", fontSize: "13px" }}>
            {letter.recipientName && <div style={{ fontWeight: 600 }}>{letter.recipientName}</div>}
            {letter.recipientTitle && <div>{letter.recipientTitle}</div>}
            {letter.companyName && <div style={{ fontWeight: 600 }}>{letter.companyName}</div>}
            {letter.companyLocation && <div>{letter.companyLocation}</div>}
          </div>
          {letter.jobTitle && (
            <p style={{ marginBottom: "24px", fontStyle: "italic", color: "#475569" }}>
              Re: Application for {letter.jobTitle}
            </p>
          )}
          <p style={{ marginBottom: "20px" }}>{recipientLine}</p>
          {letter.openingParagraph && <p style={{ marginBottom: "18px" }}>{letter.openingParagraph}</p>}
          {letter.bodyParagraph1 && <p style={{ marginBottom: "18px" }}>{letter.bodyParagraph1}</p>}
          {letter.bodyParagraph2 && <p style={{ marginBottom: "18px" }}>{letter.bodyParagraph2}</p>}
          {letter.closingParagraph && <p style={{ marginBottom: "18px" }}>{letter.closingParagraph}</p>}
          <div style={{ marginTop: "48px" }}>
            <p style={{ marginBottom: "52px" }}>{letter.signOff || "Sincerely"},</p>
            <p style={{ fontWeight: 700, borderTop: "1px solid #cbd5e1", paddingTop: "8px", display: "inline-block" }}>
              {letter.senderName || "Your Name"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // minimal
  return (
    <div style={baseStyle}>
      <div style={{ padding: "60px 72px 56px" }}>
        <div style={{ marginBottom: "56px" }}>
          <div style={{ width: "32px", height: "4px", backgroundColor: accent, marginBottom: "20px", borderRadius: "2px" }} />
          <h1 style={{ fontSize: "24px", fontWeight: 700, color: "#0f172a", margin: "0 0 4px" }}>
            {letter.senderName || "Your Name"}
          </h1>
          <div style={{ fontSize: "12px", color: "#94a3b8", display: "flex", gap: "12px" }}>
            {letter.senderEmail && <span>{letter.senderEmail}</span>}
            {letter.senderPhone && <span>{letter.senderPhone}</span>}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px", marginBottom: "48px", fontSize: "12px" }}>
          <div style={{ color: "#475569" }}>
            {letter.recipientName && <div style={{ fontWeight: 600, color: "#0f172a" }}>{letter.recipientName}</div>}
            {letter.recipientTitle && <div>{letter.recipientTitle}</div>}
            {letter.companyName && <div style={{ fontWeight: 600, color: accent }}>{letter.companyName}</div>}
            {letter.companyLocation && <div>{letter.companyLocation}</div>}
          </div>
          <div style={{ textAlign: "right", color: "#94a3b8" }}>{letter.date}</div>
        </div>
        <p style={{ marginBottom: "24px", fontWeight: 500 }}>{recipientLine}</p>
        {letter.openingParagraph && <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.openingParagraph}</p>}
        {letter.bodyParagraph1 && <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.bodyParagraph1}</p>}
        {letter.bodyParagraph2 && <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.bodyParagraph2}</p>}
        {letter.closingParagraph && <p style={{ marginBottom: "18px", color: "#334155" }}>{letter.closingParagraph}</p>}
        <div style={{ marginTop: "40px" }}>
          <p style={{ marginBottom: "44px", color: "#475569" }}>{letter.signOff || "Sincerely"},</p>
          <p style={{ fontWeight: 700, fontSize: "14px", color: "#0f172a" }}>{letter.senderName || "Your Name"}</p>
        </div>
      </div>
    </div>
  );
}
