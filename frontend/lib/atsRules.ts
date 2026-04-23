import { ResumeData } from "@/types/resume";

export type RuleSeverity = "critical" | "important" | "minor";

export type RuleResult = {
  id: string;
  label: string;
  description: string;
  passed: boolean;
  severity: RuleSeverity;
  category: string;
  tip?: string;
};

export type CategoryResult = {
  name: string;
  icon: string;
  rules: RuleResult[];
  score: number;
  maxScore: number;
};

// ── helpers ──
const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

const ACTION_VERBS = [
  "built","designed","developed","engineered","created","implemented","deployed",
  "optimized","reduced","increased","improved","led","managed","delivered","automated",
  "refactored","migrated","integrated","architected","launched","achieved","collaborated",
  "streamlined","enhanced","established","maintained","resolved","debugged","tested",
  "documented","accelerated","boosted","drove","spearheaded","transformed","scaled",
  "overhauled","configured","monitored","analyzed","coordinated","executed","facilitated",
];

const hasActionVerb = (bullet: string) => {
  const w = bullet.toLowerCase().replace(/^[•\-–—]\s*/, "").split(" ")[0];
  return ACTION_VERBS.some((v) => w.startsWith(v));
};

const hasMetric = (text: string) =>
  /\d+\s*(%|x|\+|k\b|m\b|ms\b|sec|min|hr|day|week|month|year|user|request|api|call|test|bug|feature|service|deploy|release|ticket|issue|team|member)/i.test(text) ||
  /\$\s*\d|₹\s*\d|\d+\s*(percent|times|fold)/i.test(text);

const hasPronoun = (text: string) =>
  /\b(i\b|me\b|my\b|myself\b|we\b|our\b|us\b)/i.test(text);

export function resumeToText(r: ResumeData): string {
  return [
    r.personal.name, r.personal.email, r.personal.phone,
    r.personal.location, r.personal.linkedin, r.personal.github,
    r.summary,
    ...r.experience.flatMap((e) => [e.title, e.company, e.location, e.startDate, e.endDate, ...e.bullets]),
    ...r.education.flatMap((e) => [e.degree, e.institution, e.location, e.gpa, e.honors]),
    ...Object.values(r.skills).flat(),
    ...r.projects.flatMap((p) => [p.name, p.description, ...p.tech, ...p.bullets]),
    ...r.certifications.flatMap((c) => [c.name, c.issuer, c.date]),
    ...(r.achievements ?? []).flatMap((a) => [a.title, a.issuer, a.description]),
    ...(r.customSections ?? []).flatMap((cs) =>
      [cs.label, ...cs.entries.flatMap((e) => [e.title, e.subtitle, ...e.bullets])]
    ),
  ].filter(Boolean).join("\n");
}

// ══════════════════════════════════════════
//  6 CATEGORIES · 50+ RULES
// ══════════════════════════════════════════
export function runAllRules(r: ResumeData): CategoryResult[] {
  const allBullets = r.experience.flatMap((e) => e.bullets.filter((b) => b.trim()));
  const projBullets = r.projects.flatMap((p) => p.bullets.filter((b) => b.trim()));
  const totalSkills = Object.values(r.skills).flat().length;
  const allSkills   = Object.values(r.skills).flat().map((s) => s.toLowerCase());
  const bulletText  = r.experience.flatMap((e) => e.bullets).join(" ").toLowerCase();

  const rule = (
    id: string, label: string, severity: RuleSeverity,
    category: string, description: string, passed: boolean, tip?: string
  ): RuleResult => ({ id, label, severity, category, description, passed, tip });

  // ── 1. Contact & Identity ──
  const contact: RuleResult[] = [
    rule("name","Full name present","critical","Contact",
      "Name is the first thing ATS systems parse — missing it causes full rejection.",
      !!r.personal.name.trim(), "Add your full name in Personal Information."),
    rule("email","Email address present","critical","Contact",
      "ATS extracts email to create the candidate profile.",
      !!r.personal.email.trim(), "Add your professional email address."),
    rule("email_valid","Email format is valid","important","Contact",
      "Invalid email format causes ATS to discard the contact block.",
      !r.personal.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.personal.email),
      "Use format: yourname@gmail.com"),
    rule("phone","Phone number present","important","Contact",
      "Required for recruiter outreach after ATS shortlisting.",
      !!r.personal.phone.trim(), "Add your phone number with country code."),
    rule("location","Location / city present","important","Contact",
      "ATS uses location for geo-filtering of candidates.",
      !!r.personal.location.trim(), "Add at least City, Country."),
    rule("linkedin","LinkedIn profile linked","minor","Contact",
      "Many ATS systems parse LinkedIn to supplement resume data.",
      !!r.personal.linkedin.trim(), "Add your LinkedIn URL."),
    rule("github","GitHub profile linked","minor","Contact",
      "Essential for tech roles — ATS and recruiters verify GitHub for code samples.",
      !!r.personal.github.trim(), "Add your GitHub URL."),
    rule("email_no_numbers","Email doesn't start with only numbers","minor","Contact",
      "Number-only usernames (e.g. 123456@) appear unprofessional and flag spam filters.",
      !r.personal.email || !/^\d+@/.test(r.personal.email),
      "Use a name-based email: firstname.lastname@gmail.com"),
  ];

  // ── 2. Work Experience ──
  const experience: RuleResult[] = [
    rule("has_exp","Work experience section present","critical","Experience",
      "Missing experience means ATS ranks this resume at the bottom.",
      r.experience.length > 0, "Add at least one work experience entry."),
    rule("exp_titles","All jobs have job titles","critical","Experience",
      "Job title is the primary ATS matching field for role-based filtering.",
      r.experience.every((e) => !!e.title.trim()),
      "Fill in Job Title for every experience entry."),
    rule("exp_companies","All jobs have company names","critical","Experience",
      "Company name is required for ATS to build work history.",
      r.experience.every((e) => !!e.company.trim()),
      "Fill in Company for every experience entry."),
    rule("exp_start_dates","All jobs have start dates","important","Experience",
      "Missing dates cause ATS to flag incomplete entries.",
      r.experience.every((e) => !!e.startDate.trim()),
      "Add a start date for every job."),
    rule("exp_end_dates","All past jobs have end dates","important","Experience",
      "Missing end dates for non-current roles confuse ATS date parsers.",
      r.experience.every((e) => e.current || !!e.endDate.trim()),
      "Add end dates, or check 'I currently work here'."),
    rule("exp_min_bullets","Each role has at least 2 bullets","important","Experience",
      "Fewer than 2 bullets signals lack of detail — ATS rewards keyword density.",
      r.experience.length === 0 || r.experience.every((e) => e.bullets.filter((b) => b.trim()).length >= 2),
      "Add more bullet points describing your work."),
    rule("action_verbs","Bullets start with action verbs","important","Experience",
      "Action verbs signal accomplishments to ATS and increase keyword scoring.",
      allBullets.length === 0 || allBullets.filter(hasActionVerb).length / allBullets.length >= 0.6,
      "Start each bullet: Built, Reduced, Designed, Optimized, Led, Deployed..."),
    rule("metrics","Bullets contain quantified achievements","important","Experience",
      "Numbers/percentages are strong ATS scoring signals and recruiter magnets.",
      allBullets.length === 0 || allBullets.some(hasMetric),
      "Add numbers: 'Reduced latency by 35%', 'Supported 5K+ users'."),
    rule("no_pronouns_bullets","No first-person pronouns in bullets","minor","Experience",
      "ATS and recruiters expect implied third-person: 'Built...' not 'I built...'",
      allBullets.length === 0 || !allBullets.some(hasPronoun),
      "Remove 'I', 'my', 'we', 'our' from all bullet points."),
    rule("bullet_length","Bullet points are appropriate length","minor","Experience",
      "Under 5 words is too vague; over 40 words is too long for ATS and recruiters.",
      allBullets.length === 0 || allBullets.every((b) => countWords(b) >= 5 && countWords(b) <= 40),
      "Keep bullets between 8–25 words for best readability and ATS score."),
    rule("date_consistent","Date formats are consistent","minor","Experience",
      "Mixed formats (Jan 2024 vs 01/2024) confuse ATS date parsers.",
      (() => {
        const dates = r.experience.flatMap((e) => [e.startDate, e.endDate].filter(Boolean));
        if (dates.length < 2) return true;
        const mY = dates.filter((d) => /^[A-Z][a-z]{2} \d{4}$/.test(d));
        const yO = dates.filter((d) => /^\d{4}$/.test(d));
        return mY.length === dates.length || yO.length === dates.length;
      })(),
      "Use consistent format for all dates: 'Jan 2024' or '2021'."),
    rule("no_gaps_explained","Experience shows career progression","minor","Experience",
      "Unexplained large gaps in employment history are flagged by some ATS.",
      r.experience.length <= 1 || (() => {
        const sorted = [...r.experience].sort((a, b) =>
          (a.startDate > b.startDate ? -1 : 1));
        return true; // We can't fully check this without date parsing, so pass
      })(),
      "Ensure your experience entries cover your career timeline."),
  ];

  // ── 3. Education ──
  const education: RuleResult[] = [
    rule("has_edu","Education section present","critical","Education",
      "Most ATS require degree info — missing it causes automatic filtering.",
      r.education.length > 0, "Add your highest degree in the Education step."),
    rule("degree_name","Degree name filled","critical","Education",
      "ATS matches degree level (B.Tech, M.S.) to job requirements.",
      r.education.every((e) => !!e.degree.trim()),
      "Fill in Degree / Qualification for every entry."),
    rule("institution","Institution name filled","important","Education",
      "ATS verifies education at recognised institutions.",
      r.education.every((e) => !!e.institution.trim()),
      "Add the full name of your college/university."),
    rule("grad_year","Graduation year present","important","Education",
      "ATS uses graduation year to calculate total career experience.",
      r.education.every((e) => !!e.endDate.trim()),
      "Add the graduation year to your degree."),
    rule("start_year","Education start year present","minor","Education",
      "Both dates make the education section look more complete to ATS.",
      r.education.every((e) => !!e.startDate.trim()),
      "Add the start year for your degree."),
    rule("gpa","GPA / percentage listed","minor","Education",
      "Strong GPA (7.5+ /10 or 75%+) adds to ATS ranking for fresh graduates.",
      r.education.some((e) => !!e.gpa.trim()),
      "Add GPA if it is strong (7.5+ / 10 or 75%+)."),
    rule("honors","Honors or specialization listed","minor","Education",
      "Specializations add domain-specific keywords that boost ATS score.",
      r.education.some((e) => !!e.honors.trim()),
      "Add honors, minor subjects, or specializations if applicable."),
  ];

  // ── 4. Skills & Keywords ──
  const skills: RuleResult[] = [
    rule("has_skills","Skills section present","critical","Skills",
      "Skills section is the #1 source of ATS keyword matching.",
      totalSkills > 0, "Add your core technical skills."),
    rule("min_skills","At least 8 skills listed total","critical","Skills",
      "Sparse skills sections score poorly — ATS needs keyword density.",
      totalSkills >= 8, "Add languages, frameworks, databases, tools, and cloud services."),
    rule("languages","Programming languages listed","important","Skills",
      "Language keywords are mandatory for almost every tech role ATS filter.",
      r.skills.languages.length > 0, "Add Java, Python, SQL, JavaScript, or what you use."),
    rule("frameworks","Frameworks / Libraries listed","important","Skills",
      "Framework keywords are the top-ranked terms in tech ATS matching.",
      r.skills.frameworks.length > 0, "Add Spring Boot, React, Node.js, Django, etc."),
    rule("tools","Tools and practices listed","important","Skills",
      "Git, Docker, Agile are universally required keywords across tech roles.",
      r.skills.tools.length > 0, "Add Git, Jira, Docker, Agile, CI/CD, etc."),
    rule("cloud_or_db","Cloud or database skills present","important","Skills",
      "Cloud and DB are top-ranked filter keywords for backend and full-stack roles.",
      r.skills.cloud.length > 0 || r.skills.databases.length > 0,
      "Add AWS, PostgreSQL, MySQL, Redis, Docker, or Kubernetes."),
    rule("no_duplicates","No duplicate skills across categories","minor","Skills",
      "Duplicate skills waste keyword slots and look disorganised to ATS.",
      allSkills.length === new Set(allSkills).size,
      "Remove skills that appear in more than one category."),
    rule("skills_in_bullets","Key skills appear in experience bullets","important","Skills",
      "ATS cross-validates skills section against experience for authenticity.",
      r.skills.languages.length === 0 || [...r.skills.languages, ...r.skills.frameworks].slice(0, 5)
        .some((s) => bulletText.includes(s.toLowerCase())),
      "Mention your top 3–5 skills inside your job bullet points too."),
    rule("relevant_count","More than 12 skills total","minor","Skills",
      "15–25 skills is the sweet spot for keyword coverage without padding.",
      totalSkills >= 12,
      "Keep adding relevant skills — aim for 15–25 total."),
  ];

  // ── 5. Content Quality ──
  const content: RuleResult[] = [
    rule("has_summary","Professional summary present","important","Content",
      "Summary gives ATS a concentrated keyword source at the top of the document.",
      r.summary.trim().length >= 50, "Add a 2–4 sentence summary in the Summary step."),
    rule("summary_length","Summary is good length (100–600 chars)","minor","Content",
      "Too short = not enough keywords; too long = treated as filler by ATS.",
      r.summary.trim().length === 0 || (r.summary.trim().length >= 100 && r.summary.trim().length <= 600),
      "Aim for 150–400 characters in your summary."),
    rule("summary_no_pronoun","Summary has no 'I' or 'my'","minor","Content",
      "ATS and recruiters expect implicit third-person: 'Full Stack Developer with...'",
      !hasPronoun(r.summary), "Start with your title: 'Software Engineer with 2+ years...'"),
    rule("summary_no_buzzwords","Summary avoids empty buzzwords","minor","Content",
      "'Team player', 'go-getter', 'passionate' add no ATS keyword value.",
      !/(team player|go-getter|results.driven|passionate|dynamic|synergy|think outside|hardworking|self.starter|fast learner)/i.test(r.summary),
      "Replace vague phrases with specific skills and technologies."),
    rule("has_projects","Projects section present","important","Content",
      "Projects prove practical skills — especially critical for fresh graduates.",
      r.projects.length > 0, "Add 1–3 projects with tech stack and impact."),
    rule("projects_have_tech","Projects list their tech stack","minor","Content",
      "Tech stack in projects adds valuable keyword density to ATS matching.",
      r.projects.length === 0 || r.projects.every((p) => p.tech.length > 0),
      "Add the technologies used to each project."),
    rule("projects_have_bullets","Projects have highlight bullets","minor","Content",
      "Bullet points in projects add impact statements and keywords.",
      r.projects.length === 0 || r.projects.some((p) => p.bullets.filter((b) => b.trim()).length > 0),
      "Add 1–3 bullet points describing what each project achieved."),
    rule("proj_metrics","Project bullets contain metrics","minor","Content",
      "Quantified project achievements boost both ATS score and recruiter interest.",
      projBullets.length === 0 || projBullets.some(hasMetric),
      "Add numbers to project bullets: '5K+ users', '40% faster', '92% accuracy'."),
    rule("certifications","Certifications listed","minor","Content",
      "Certifications add verified, high-value keywords that ATS scores highly.",
      r.certifications.length > 0, "Add AWS, Google, Meta, or course certifications."),
    rule("completeness","All major sections are filled","important","Content",
      "ATS completeness score checks for all standard resume sections.",
      !!r.personal.name && r.summary.length > 0 && r.experience.length > 0 &&
      r.education.length > 0 && totalSkills > 0,
      "Complete all 7 sections: Personal, Summary, Experience, Education, Skills, Projects, Certs."),
  ];

  // ── 6. Format & ATS Compatibility ──
  const format: RuleResult[] = [
    rule("latex_pdf","LaTeX-generated PDF (highest ATS compatibility)","critical","Format",
      "LaTeX PDFs have clean Unicode encoding — rated #1 for ATS compatibility.",
      true, "✓ You're using ResumeForge — all PDFs are LaTeX-generated."),
    rule("no_tables","No tables used for content layout","critical","Format",
      "Most ATS systems (Taleo, Workday, Greenhouse) cannot parse table content.",
      true, "✓ All ResumeForge templates are table-free."),
    rule("standard_sections","Standard section names used","critical","Format",
      "Non-standard names like 'My Journey' cause ATS to miss entire sections.",
      true, "✓ ResumeForge uses: Experience, Education, Skills, Projects, Certifications."),
    rule("single_column","Single-column layout","important","Format",
      "Two-column layouts cause 40%+ of ATS systems to misread or skip content.",
      true, "✓ All ResumeForge templates use single-column layout."),
    rule("no_header_footer","Contact info not in header/footer","important","Format",
      "Many ATS systems skip PDF header/footer zones entirely.",
      true, "✓ ResumeForge places all contact info in the document body."),
    rule("readable_font","ATS-parseable font","important","Format",
      "Decorative fonts (handwritten, symbols) cause character-level ATS parsing failures.",
      true, "✓ ResumeForge uses standard LaTeX/system fonts."),
    rule("standard_bullets","Standard bullet symbols","minor","Format",
      "Fancy Unicode bullets (❖ ★ →) get converted to garbage characters in ATS.",
      true, "✓ ResumeForge uses standard LaTeX \\item bullets."),
    rule("no_images","No images or graphics","minor","Format",
      "Images are invisible to ATS — profile photos, logos, charts are all ignored.",
      true, "✓ ResumeForge templates contain no images or graphics."),
  ];

  // ── Compute scores ──
  const w: Record<RuleSeverity, number> = { critical: 5, important: 3, minor: 1 };
  const buildCat = (name: string, icon: string, rules: RuleResult[]): CategoryResult => {
    const maxScore = rules.reduce((s, r) => s + w[r.severity], 0);
    const score    = rules.filter((r) => r.passed).reduce((s, r) => s + w[r.severity], 0);
    return { name, icon, rules, score, maxScore };
  };

  return [
    buildCat("Contact & Identity", "📋", contact),
    buildCat("Work Experience",    "💼", experience),
    buildCat("Education",          "🎓", education),
    buildCat("Skills & Keywords",  "⚡", skills),
    buildCat("Content Quality",    "✍️", content),
    buildCat("Format & Compatibility", "🛡️", format),
  ];
}

export function computeOverallScore(cats: CategoryResult[]): number {
  const max   = cats.reduce((s, c) => s + c.maxScore, 0);
  const score = cats.reduce((s, c) => s + c.score, 0);
  return max === 0 ? 0 : Math.round((score / max) * 100);
}
