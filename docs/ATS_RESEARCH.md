# Applicant Tracking Systems (ATS): Comprehensive Research Document

> Research-grade reference for building a competitive ATS scoring engine.  
> Last updated: April 2026

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [How ATS Systems Work — Technical Deep-Dive](#2-how-ats-systems-work--technical-deep-dive)
   - 2.1 [Document Parsing: PDF and DOCX](#21-document-parsing-pdf-and-docx)
   - 2.2 [Section Detection and Normalization](#22-section-detection-and-normalization)
   - 2.3 [Keyword Matching Algorithms](#23-keyword-matching-algorithms)
   - 2.4 [Boolean Search and Query Logic](#24-boolean-search-and-query-logic)
   - 2.5 [Scoring and Ranking Algorithms](#25-scoring-and-ranking-algorithms)
   - 2.6 [Job Description Parsing](#26-job-description-parsing)
   - 2.7 [Weighted Scoring: Must-Have vs. Nice-to-Have](#27-weighted-scoring-must-have-vs-nice-to-have)
3. [ATS Scoring by Role Family](#3-ats-scoring-by-role-family)
4. [Major Commercial ATS Platforms](#4-major-commercial-ats-platforms)
5. [Research Papers and Academic Studies](#5-research-papers-and-academic-studies)
6. [Open Source ATS Projects and Tools](#6-open-source-ats-projects-and-tools)
7. [ATS Optimization: Facts vs. Myths](#7-ats-optimization-facts-vs-myths)
8. [Anti-Bias, Fairness, and Regulatory Research](#8-anti-bias-fairness-and-regulatory-research)
9. [Current Limitations and Future Directions](#9-current-limitations-and-future-directions)
10. [Key Statistics Summary](#10-key-statistics-summary)
11. [References and Sources](#11-references-and-sources)

---

## 1. Executive Summary

Applicant Tracking Systems (ATS) are software platforms that manage the full recruitment lifecycle — from job posting and resume collection to candidate screening, scoring, and disposition. As of 2024–2025, **98% of Fortune 500 companies** use ATS software, and the global ATS market was valued at **USD 1.79 billion in 2024**, projected to reach **USD 4.05 billion by 2033** (CAGR ~10.7%).

The core promise of ATS is efficiency: large enterprises receive hundreds or thousands of applications per role. The systems reduce human screening time by automatically parsing, matching, and ranking candidates. However, the practical reality is more nuanced:

- ATS systems do **not** uniformly auto-reject resumes based on formatting alone — 92% of recruiters confirm rejections are manual or triggered only by explicit knockout filters.
- The widely-cited "75% of resumes rejected by ATS" figure traces to a defunct 2013 startup and lacks empirical support.
- What is empirically supported: **88% of companies** acknowledge their systems screen out qualified candidates because of keyword mismatches, not qualification gaps. An estimated **27 million Americans** are systematically filtered from jobs they are qualified for annually.
- Modern ATS platforms are evolving from pure keyword-matching engines toward semantic NLP models, LLM-based scoring, and skills-ontology matching — but legacy systems (notably Taleo) still dominate large enterprises and remain heavily reliant on exact-match keyword logic.

---

## 2. How ATS Systems Work — Technical Deep-Dive

### 2.1 Document Parsing: PDF and DOCX

The first step in any ATS pipeline is raw text extraction from the submitted document. This step is the most consequential for candidate success because a parsing failure means the system has no text to evaluate regardless of resume quality.

#### File Format Behavior

| Format | Parse Reliability | Notes |
|--------|------------------|-------|
| DOCX (Microsoft Word) | Highest | XML-based structure; parsed reliably across all major ATS platforms |
| PDF (text-based) | High | Requires text-selectable PDF; exports from Word/Google Docs parse well |
| PDF (image-based / scanned) | Fails | ATS cannot extract text; treated as blank document |
| PDF (Canva/Illustrator) | Low-Medium | Text stored as graphical vector paths with non-standard encoding |
| TXT | High | 100% parseable but loses all formatting structure |
| RTF | Medium | Supported by most platforms; some edge cases with embedded objects |

**Key technical principle:** If you cannot highlight and copy text in your PDF using a standard PDF reader, an ATS cannot read it either. Modern ATS platforms (Greenhouse, Lever, Workday) handle standard text-based PDFs well; legacy systems (Taleo, iCIMS on older configurations) are more brittle.

#### Parsing Failure Triggers

- **Multi-column layouts**: Some parsers (especially older Taleo and iCIMS configurations) read columns left-to-right then top-to-bottom, causing content from column 2 to be interleaved mid-sentence with column 1.
- **Tables**: Many parsers strip table structure entirely, leaving content jumbled or missing.
- **Headers and footers**: Most ATS platforms ignore content placed in document header/footer regions entirely.
- **Non-standard fonts and character encoding**: Unusual fonts can cause spacing errors, character repetition, or dropped content.
- **Embedded images**: Charts, logos, or photo headshots are invisible to text parsers.

Industry data suggests that **43% of resumes with parsing errors are rejected before human review** (Workable, 2024).

#### How Text Extraction Works (Technical)

```
PARSING PIPELINE:
1. File ingestion → MIME type detection
2. Format-specific extraction:
   - DOCX: Unzip XML → parse w:t elements from word/document.xml
   - PDF (text): Extract text streams from content stream operators (Tj, TJ, T*)
   - PDF (image): Attempt OCR via Tesseract or cloud OCR API
3. Unicode normalization (handle special chars, ligatures)
4. Whitespace normalization (remove redundant spaces, line breaks)
5. Raw text output → Section Detection stage
```

---

### 2.2 Section Detection and Normalization

After raw text extraction, the ATS identifies which section each piece of text belongs to. Systems maintain internal dictionaries of recognized section headers.

**Standard recognized headers (safe to use):**
- Work Experience / Professional Experience / Employment History
- Education / Academic Background
- Skills / Technical Skills / Core Competencies
- Certifications / Licenses / Credentials
- Summary / Professional Summary / Objective
- Projects / Key Projects
- Awards / Honors / Achievements

**Non-standard headers that may fail detection:**
- "What I've Built" (instead of Projects)
- "My Journey" (instead of Experience)
- "Things I Know" (instead of Skills)

When a section header is not recognized, the content following it may be attributed to the wrong section or ignored entirely. This creates asymmetric scoring: the same skills listed under an unrecognized header may score 0 while the identical skills under a recognized header would score normally.

---

### 2.3 Keyword Matching Algorithms

Once text is extracted and sections are classified, the ATS compares resume content against the job description. Three matching strategies exist, and different platforms use different combinations:

#### 2.3.1 Exact Match (Lexical)

The simplest approach: direct string comparison. The system checks whether the exact word or phrase from the job description appears in the resume.

```python
# Pseudocode: Exact keyword matching
def exact_match_score(resume_text, required_keywords):
    score = 0
    matched = []
    for keyword in required_keywords:
        if keyword.lower() in resume_text.lower():
            score += 1
            matched.append(keyword)
    return score / len(required_keywords), matched
```

**Problem:** "Machine Learning" does not match "ML". "Managed" does not match "Manages". Exact match has a high false-negative rate.

**Used by:** Oracle Taleo (primary), older iCIMS configurations, most legacy systems.

#### 2.3.2 Fuzzy Matching (Edit Distance)

Uses **Levenshtein distance** to allow minor variations: plurals, tense changes, minor spelling differences. A Levenshtein distance of ≤ 2 character edits is the typical threshold.

```python
# Pseudocode: Fuzzy keyword matching (Levenshtein)
from difflib import SequenceMatcher

def fuzzy_match_score(resume_text, keyword, threshold=0.85):
    words = resume_text.lower().split()
    for word in words:
        ratio = SequenceMatcher(None, word, keyword.lower()).ratio()
        if ratio >= threshold:
            return True
    return False
```

**Handles:** "managing" ≈ "managed", "developer" ≈ "developers", minor typos.  
**Does not handle:** Abbreviations (ML ≠ Machine Learning), synonyms (leadership ≠ people management).

#### 2.3.3 Semantic Matching (NLP / Embedding-Based)

Modern ATS platforms use NLP techniques to understand conceptual relationships rather than surface-level text similarity. Two primary approaches:

**TF-IDF + Cosine Similarity (Traditional NLP):**
```
TF(t, d)  = (count of term t in document d) / (total terms in d)
IDF(t)    = log(N / df(t))   where N = total documents, df(t) = docs containing t
TF-IDF    = TF(t, d) × IDF(t)

Cosine Similarity = (A · B) / (||A|| × ||B||)
  where A = TF-IDF vector of resume
        B = TF-IDF vector of job description
  Score ∈ [0, 1]; higher = better match
```

Research implementations of TF-IDF + cosine similarity for resume-JD matching have achieved **precision 0.85, recall 0.75, F1-score 0.80** (JETIR, 2023).

**BERT / Transformer Embeddings (Modern NLP):**

BERT (Bidirectional Encoder Representations from Transformers) and its variants (RoBERTa, DistilBERT, Sentence-BERT) convert text into dense vector representations in a high-dimensional semantic space. Conceptually related phrases end up close together in this space.

```
resume_vector = BERT_encoder(resume_text)        # e.g., 768-dimensional vector
jd_vector     = BERT_encoder(job_description)
similarity    = cosine_similarity(resume_vector, jd_vector)
```

The **Resume2Vec** framework (MDPI Electronics, February 2025) compared multiple encoder and decoder architectures for ATS matching and achieved **+15.85% improvement in nDCG** and **+15.94% improvement in Ranked Biased Overlap** over conventional ATS systems.

The **arXiv paper 1910.03089** (Bharadwaj et al.) demonstrated BERT achieving **72.77% accuracy** in predicting section classification (Bio, Experience, Education) in LinkedIn-format resumes, substantially outperforming TF-IDF baselines.

**Key semantic relationships modern systems can recognize:**
- "Python" ↔ "data science" context vs. "web development" context (same keyword, different role relevance)
- "team leadership" ≈ "people management" ≈ "managed a team of"
- "data visualization" → implies familiarity with Tableau, Power BI, matplotlib

---

### 2.4 Boolean Search and Query Logic

Recruiters use Boolean operators within ATS search interfaces to find matching candidates from their applicant pool. Understanding this is critical because it informs how resumes need to be written.

#### Core Boolean Operators

| Operator | Function | Example |
|----------|----------|---------|
| `AND` | Both terms must be present (narrows results) | `Python AND machine learning` |
| `OR` | Either term acceptable (broadens results) | `("machine learning" OR "ML")` |
| `NOT` | Excludes term from results | `project manager NOT construction` |
| `"phrase"` | Exact phrase match | `"natural language processing"` |
| `*` (wildcard) | Prefix match for variants | `develop*` → developer, development, developing |
| `()` | Groups OR statements | `(react OR vue OR angular)` |

**Practical implication:** A recruiter searching for `("machine learning" OR "ML") AND Python AND (AWS OR Azure OR GCP)` will only surface candidates whose resumes contain those exact strings. A resume stating "artificial intelligence" without "ML" or "machine learning" would be missed.

**Taleo's advanced search** (documented in Oracle Taleo Enterprise 21c documentation) supports all standard Boolean operators plus a "Related Terms" option that expands OR queries with system-determined synonyms — the closest Taleo comes to semantic matching.

---

### 2.5 Scoring and Ranking Algorithms

After parsing and keyword extraction, ATS systems compute a composite score for each application. Scoring models vary by platform, but most use weighted combinations of the following factors:

#### Standard Scoring Components

| Component | Typical Weight | Description |
|-----------|---------------|-------------|
| Keyword / Skills Match | 40–50% | % of required and preferred keywords present |
| Experience Level | 20–25% | Years of experience vs. required threshold |
| Education Match | 10–15% | Degree level and field match |
| Section Completeness | 10–15% | Presence of all expected resume sections |
| Certification Match | 5–10% | Required/preferred credentials present |
| Recency | Variable | More recent experience weighted higher |

**Sample composite scoring formula:**
```
ATS_Score = (0.45 × keyword_match%)
          + (0.25 × experience_match%)
          + (0.15 × education_match%)
          + (0.10 × completeness_score%)
          + (0.05 × certification_match%)
```

**Keyword match calculation:**
```
keyword_match% = (matched_required_keywords × weight_required
               + matched_preferred_keywords × weight_preferred)
               / (total_required × weight_required
               + total_preferred × weight_preferred)

where: weight_required = 3.0
       weight_preferred = 1.0
```

This means required keywords carry 3× the weight of preferred ones. The 22Skills platform explicitly documented using this 3:1 ratio in their scoring model.

**Score thresholds typically used by recruiters:**
- < 50%: Automatically filtered in most configurations
- 50–69%: Reviewed only when applicant pool is thin
- 70–74%: Passes most enterprise screening floors (MNC / large IT)
- 75–79%: Target threshold for competitive roles
- 80%+: Strongly competitive; common requirement for top-tier tech and finance roles
- 90%+: Near-perfect match; rare but achievable with targeted resume customization

**Section placement scoring:** Skills and keywords in the Summary and Skills sections score higher than identical terms buried in older job experience bullets. Some platforms apply a recency multiplier to keywords appearing in more recent roles.

---

### 2.6 Job Description Parsing

Job descriptions are parsed through a similar NLP pipeline to extract the requirements the ATS will match against:

1. **Section segmentation**: Identify "Required Qualifications", "Preferred Qualifications", "Responsibilities", "About the Role"
2. **Requirement extraction**: Named Entity Recognition (NER) to identify skills, tools, certifications, degrees, years of experience
3. **Requirement classification**: Required vs. Preferred vs. Nice-to-Have
4. **Knockout filter extraction**: Identify hard requirements ("Must have active TS/SCI clearance", "CPA required", "5+ years required")
5. **Keyword normalization**: Standardize variants ("JS" → "JavaScript", "k8s" → "Kubernetes")

Knockout filters (also called "screener questions" or "qualifying questions") are binary disqualifiers that eliminate candidates regardless of overall match score. Common examples:
- Geographic eligibility ("Must be authorized to work in the US")
- Certification requirements ("Must hold active PMP certification")
- Experience minimums ("Minimum 5 years of software engineering experience")
- Security clearance requirements

---

### 2.7 Weighted Scoring: Must-Have vs. Nice-to-Have

The distinction between required and preferred qualifications is the single most important scoring lever. A candidate matching all preferred keywords but missing one critical required keyword will score below a candidate who only matches required keywords.

**Industry-standard priority scoring (1–3 scale):**
- **Priority 3 (Critical/Required):** Strict requirements; absence is a near-disqualifier
- **Priority 2 (Preferred):** Good to have; significant scoring weight
- **Priority 1 (Nice-to-Have):** Minimal impact on overall score

**Recruiter customization:** Most enterprise ATS platforms allow recruiters to customize weights when configuring a job requisition. A fintech company posting a senior engineering role might set Python as Priority 3, while a general software engineering role at a consulting firm might set it as Priority 2.

---

## 3. ATS Scoring by Role Family

Scoring mechanics are fundamentally the same across roles, but the **vocabulary, keyword categories, and weighting patterns** differ substantially by role family. Below is a breakdown of what ATS systems (and the recruiters configuring them) prioritize by role type.

### 3.1 Software Engineering / Technical Roles

**Keyword categories weighted heavily:**
- Programming languages: Python, Java, JavaScript/TypeScript, Go, Rust, C++, SQL
- Frameworks and tools: React, Node.js, Django, Spring Boot, FastAPI
- Infrastructure: AWS, Azure, GCP, Docker, Kubernetes, Terraform
- Practices: CI/CD, TDD, microservices, system design, API design
- Databases: PostgreSQL, MySQL, MongoDB, Redis, DynamoDB

**ATS behavior:** Skill-keyword heavy; exact and fuzzy matching dominate. Years of experience in specific technologies are extracted and compared to JD requirements. GitHub profile links, portfolio URLs, and open-source contributions are generally ignored by ATS (though noticed by humans).

**Score target:** 80%+ on technical roles at large tech companies. Keyword mirroring from the JD is highly effective.

### 3.2 Product Management

**Keyword categories weighted:**
- Discovery: user research, customer interviews, Jobs-to-Be-Done, design thinking
- Delivery: agile, scrum, sprint planning, roadmap, backlog management, Jira
- Analytics: A/B testing, funnel analysis, cohort analysis, NPS, OKRs, KPIs
- Domain terms: B2B, B2C, SaaS, marketplace, platform, API products
- Leadership: cross-functional, stakeholder management, go-to-market, launch

**ATS behavior:** Mixed — requires balancing hard tool/methodology keywords with softer leadership language. Many PM JDs emphasize "impact" with quantified outcomes; ATS increasingly parses for numeric metrics in bullets.

**Score target:** 75%+ is typically sufficient for PM roles; pure keyword saturation is less critical than for engineering.

### 3.3 Data Science / Machine Learning

**Keyword categories weighted:**
- Languages: Python, R, SQL, Scala
- ML frameworks: TensorFlow, PyTorch, scikit-learn, XGBoost, Keras, Hugging Face
- Math/stats: regression, classification, clustering, statistical modeling, hypothesis testing
- MLOps: MLflow, Kubeflow, feature stores, model monitoring, A/B testing
- Data infra: Spark, Airflow, dbt, Snowflake, BigQuery

**ATS behavior:** Context-aware scoring is increasingly important — "Python" in a data science context scores differently than in a web development context. Certifications (AWS ML Specialty, Google Professional Data Engineer) carry significant weight.

### 3.4 Finance and Accounting

**Keyword categories weighted:**
- Certifications (knockout-level): CPA, CFA (I/II/III), CMA, FRM, CFP, Series 7/63/65, CAIA
- Technical: GAAP, IFRS, FASB, SEC reporting, Sarbanes-Oxley (SOX), financial modeling, DCF, LBO
- Tools: Excel (advanced), Bloomberg, FactSet, SAP, Oracle Financials, Hyperion, Workday Finance
- Functional: financial statements, variance analysis, budget planning, audit, M&A, due diligence

**ATS behavior:** Certification terms function as hard knockout filters. ATS systems look for both the spelled-out name AND the abbreviation (e.g., "Chartered Financial Analyst (CFA)" not just "CFA"). Regulated terminology (SOX, PCAOB, GAAP) is heavily weighted for appropriate roles.

**Critical tip:** Always include both the full credential name and acronym to handle both exact-match and abbreviation-match queries.

### 3.5 Healthcare / Medical

**Keyword categories weighted:**
- Licenses: RN, MD, DO, NP, PA, LPN, PharmD, LCSW — must include license numbers in some applications
- Specializations: cardiology, oncology, critical care, emergency medicine, perioperative
- Certifications: BLS, ACLS, PALS, NIHSS, Epic EMR certified
- Compliance: HIPAA, Joint Commission, CMS, OSHA healthcare
- Technical: Epic, Cerner, MEDITECH, Allscripts (EMR systems)

**ATS behavior:** License verification fields are often mandatory form fields (not resume-parsed) in healthcare ATS. EMR/EHR system proficiency is a frequent knockout filter for clinical roles.

### 3.6 Marketing and Creative

**Keyword categories weighted:**
- Digital: SEO, SEM, PPC, Google Ads, Facebook Ads, programmatic, DSP
- Analytics: Google Analytics, Adobe Analytics, Mixpanel, UTM tracking, attribution modeling
- Tools: HubSpot, Salesforce Marketing Cloud, Marketo, Pardot, Mailchimp
- Metrics: CAC, LTV, ROAS, CTR, conversion rate, MQL, SQL, pipeline
- Content: content strategy, editorial calendar, brand voice, copywriting, A/B testing

**ATS behavior:** Campaign performance metrics (quantified results) are increasingly extracted and weighted. Creative roles at modern companies often emphasize "portfolio" links — not parseable by ATS but critical for human reviewers.

### 3.7 Executive and Leadership Roles

**Keyword categories weighted:**
- Strategy: P&L ownership, strategic planning, digital transformation, business development, M&A integration
- Scale: headcount managed, revenue managed, board interaction, C-suite, enterprise
- Outcomes: EBITDA, revenue growth %, market expansion, turnaround, IPO experience
- Leadership: organizational design, change management, culture, talent development, succession planning

**ATS behavior:** Executive searches often bypass standard ATS screening and use executive search firms. When ATS is used for VP/C-suite roles, tenure and recency are weighted heavily — 10+ years in a domain, progressively increasing scope. Strategic vocabulary and quantified business outcomes in role descriptions score well.

---

## 4. Major Commercial ATS Platforms

### Market Overview

The global ATS market was valued at **USD 1.79 billion in 2024**. The top vendors by enterprise market share are iCIMS (10.7%), Oracle (Taleo), Workday, SAP SuccessFactors, and Greenhouse. As of 2024, a detectable ATS is present on **97.8% of Fortune 500 career sites**.

---

### 4.1 Oracle Taleo

**Market position:** One of the most widely deployed enterprise ATS globally; dominant in large corporations and government.

**Scoring methodology:**
- **Pure keyword-matching engine**: Taleo uses exact match as its primary scoring mechanism. It does NOT natively understand synonyms or semantic equivalents.
- **Quantified evidence**: Analysis of 40,000+ Taleo submissions showed resumes with **15+ exact keyword matches** from the JD ranked in the **top quartile 73% of the time**; resumes with fewer than 8 exact matches ranked in the **bottom half 89% of the time** (TalentTuner, 2026 analysis).
- **Job profile matching**: Resumes that mirror the exact requisition title, skill groupings, and certification names score disproportionately higher.
- **Boolean search**: Full support for AND/OR/NOT operators, quotation marks, wildcards, and parentheses. "Related Terms" option applies system-defined synonym expansion via OR.

**Key weakness:** Zero tolerance for terminology variation without synonym expansion. "ML" does not match "Machine Learning" unless Related Terms is enabled.

**Recruiter tools:** Candidate ranking lists, configurable knockout questions, requisition-level scoring customization.

---

### 4.2 Workday Recruiting

**Market position:** Tier-1 enterprise platform; strong in Fortune 500, financial services, and healthcare.

**Scoring methodology:**
- **Skills-based matching**: Workday maintains an internal skills ontology. It maps resume skills to its taxonomy and matches against JD skill requirements.
- **AI integration (2024)**: Workday acquired **HiredScore** in early 2024, adding AI-powered candidate ranking and "talent orchestration" — surfacing strong-fit past applicants and internal employees for open roles.
- **Candidate ranking**: AI-led ranking based on job relevance and historical success signals; prioritizes who recruiters see first.
- **Semantic capabilities**: More advanced than Taleo; can recognize conceptually related skills within its taxonomy.

**Unique feature:** Workday Recruiting integrates with the full Workday HCM suite, enabling matching against internal mobility pools and past candidate records.

---

### 4.3 Greenhouse

**Market position:** Popular at mid-market and growth-stage tech companies; market leader in structured hiring.

**Scoring methodology:**
- **Human-centric, scorecard-based**: Greenhouse does NOT auto-reject or algorithmically score resumes. Every rejection is a manual human decision.
- **Structured scorecards**: Before a requisition opens, hiring teams define a scorecard of attributes. Interviewers rate each attribute: Strong No / No / Yes / Strong Yes.
- **Independent assessment**: Reviewers submit scorecards independently before group debrief, preventing anchoring bias.
- **No mathematical average**: The scorecard data informs human judgment rather than producing an automated hire/no-hire decision.

**Key differentiator:** Greenhouse is the most "human in the loop" of the major ATS platforms. Its scoring philosophy is qualitative, not algorithmic. ATS optimization for Greenhouse centers on passing the human reader's eye scan.

---

### 4.4 Lever

**Market position:** Popular at Series B+ tech startups and mid-market companies.

**Scoring methodology:**
- **Structured hiring methodology**: Similar to Greenhouse, Lever emphasizes process consistency and structured interview plans.
- **Candidate scoring**: Lever uses configurable evaluation forms with numerical ratings.
- **Sourcing integration**: Lever TRM (Talent Relationship Management) merges ATS and CRM, tracking sourced candidates through a single pipeline.
- **AI assistance**: Lever (now part of Employ Inc.) has added AI-assisted screening and scoring, but human review remains central.

---

### 4.5 iCIMS

**Market position:** Largest pure-play ATS vendor by market share (10.7%); dominant in high-volume hiring sectors.

**Scoring methodology:**
- **Linguistic / ML-based semantic matching**: Unlike Taleo, iCIMS uses machine learning for semantic matching, recognizing conceptually related terms.
- **AI Screening (2024–2025)**: Added AI-powered screening capabilities that go beyond keyword matching.
- **High-volume optimization**: Built for enterprises processing thousands of applications per requisition.
- **Job matching score**: Produces a relevance percentage score that incorporates both keyword overlap and semantic similarity.

**Key advantage over Taleo:** Handles terminology variation more gracefully; "React" and "ReactJS" are treated as equivalent; some synonym mapping is built in.

---

### 4.6 SAP SuccessFactors Recruiting

**Market position:** Dominant in enterprises already committed to the SAP ecosystem; strong in manufacturing, retail, and global enterprises.

**Scoring methodology:**
- **Competency framework matching**: SuccessFactors uses SAP's competency frameworks, matching candidates against defined competency profiles rather than raw keywords.
- **SAP AI Business Services**: Integrated AI capabilities across the full employee lifecycle, including matching algorithms informed by internal performance data.
- **Skills graph**: Connected to SAP's enterprise skills taxonomy.

**Key characteristic:** Most tightly integrated with enterprise HR data — compensation, performance, succession planning all inform recruiting algorithms. Best for organizations already deep in the SAP ecosystem.

---

### 4.7 BambooHR

**Market position:** SMB and mid-market focused; simpler feature set than enterprise competitors.

**Scoring methodology:**
- **Lightweight filtering**: Knockout questions and basic keyword filtering; less sophisticated scoring than enterprise platforms.
- **Human-first design**: Primarily a workflow tool; scoring is minimal. Resumes go directly to hiring manager dashboards.
- **No semantic matching**: Relies on recruiter review rather than algorithmic ranking for most scoring decisions.

---

### 4.8 Jobvite

**Market position:** Mid-market; historically strong in tech, media, and consumer brands.

**Scoring methodology:**
- **Social + skills matching**: Jobvite pioneered social recruiting features; its matching algorithm incorporates social profile data (LinkedIn, GitHub) alongside resume content.
- **AI screening**: Part of the Employ Inc. platform portfolio; uses AI to flag high-match candidates.
- **Semantic capabilities**: More advanced than Taleo; linguistic analysis for skills extraction.

---

### 4.9 SmartRecruiters

**Market position:** Mid-to-enterprise; growing market share with AI-first positioning.

**Scoring methodology:**
- **Winston Match AI**: SmartRecruiters' AI matching engine automatically parses resumes with high accuracy and assigns an **explainable Match Score (0–100)** to every candidate based on "true potential, not just keywords."
- **Transparent scoring**: Explains to recruiters *why* a candidate scored as they did — which requirements were matched and which were not.
- **No auto-rejection**: AI scores inform human decisions; no automated rejection.
- **Dynamic scheduling**: The platform also automates interview scheduling (claiming 97% reduction in scheduling effort).

---

### 4.10 Ashby

**Market position:** Modern AI-first platform; dominant at Y Combinator companies and high-growth tech startups.

**Scoring methodology:**
- **Data-driven hiring analytics**: Ashby emphasizes funnel metrics and sourcing analytics over pure algorithmic scoring.
- **AI-assisted matching**: Sophisticated AI scoring at a lower price point than enterprise competitors.
- **Pipeline analytics**: Time-to-hire, source quality, and stage conversion metrics are first-class features.
- **Transparency**: Like Greenhouse, maintains structured evaluation forms with human review.

---

### Platform Comparison Matrix

| Platform | Matching Type | Auto-Reject | AI Scoring | Best For |
|----------|--------------|-------------|-----------|---------|
| Taleo (Oracle) | Exact keyword | No (knockout filters only) | Basic | Large enterprise legacy |
| Workday | Skills ontology + semantic | No | Yes (HiredScore) | Fortune 500 |
| Greenhouse | Human scorecard | No | No (human-first) | Structured hiring, tech |
| Lever | Structured evaluation | No | Limited | Growth-stage tech |
| iCIMS | Semantic / ML | No | Yes | High-volume hiring |
| SAP SuccessFactors | Competency framework | No | Yes | SAP enterprises |
| BambooHR | Basic keyword filter | No | Minimal | SMBs |
| Jobvite | Social + semantic | No | Yes | Mid-market |
| SmartRecruiters | AI (Winston Match) | No | Yes (explainable) | Mid-enterprise |
| Ashby | Data-driven + AI | No | Yes | Tech startups |

---

## 5. Research Papers and Academic Studies

### 5.1 Resume Parsing and NLP

**[P1] Bharadwaj et al. (2019). "End-to-End Resume Parsing and Finding Candidates for a Job Description Using BERT."**  
*arXiv:1910.03089*  
Demonstrates BERT-based resume section classification achieving 72.77% accuracy in predicting section membership (Bio, Experience, Education). Establishes that transformer models substantially outperform earlier NLP approaches for resume understanding.

**[P2] "Smart-Hiring: An Explainable End-to-End Pipeline for CV Information Extraction and Job Matching."**  
*arXiv:2511.02537v1 (2024)*  
Combines Named Entity Recognition for CV information extraction with job matching via semantic embeddings. Proposes explainable pipeline — each matching decision includes human-readable justification. Uses TF-IDF for keyword selection, PageRank for keyword weighting, and BERT for semantic matching.

**[P3] "Resume2Vec: Transforming Applicant Tracking Systems with Intelligent Resume Embeddings for Precise Candidate Matching."**  
*MDPI Electronics, Vol. 14, Issue 4 (February 2025)*  
Compares encoder models (BERT, RoBERTa, DistilBERT) and decoder models (GPT, Gemini, Llama) for resume-JD embedding and matching. Key findings:
- **+15.85% improvement in nDCG** over conventional ATS
- **+15.94% improvement in Ranked Biased Overlap (RBO)** over conventional ATS
- Best performance in mechanical engineering and health/fitness domains

**[P4] "Resume Ranking with TF-IDF, Cosine Similarity and Named Entity Recognition."**  
*ResearchGate, 2024*  
Implements combined TF-IDF + cosine similarity + NER pipeline for resume ranking. Achieved precision 0.85, recall 0.75, F1 0.80 on test dataset. Demonstrates that NER-augmented TF-IDF substantially outperforms pure TF-IDF for domain-specific terminology.

**[P5] "Zero-Shot Resume–Job Matching with LLMs via Structured Prompting and Semantic Embeddings."**  
*MDPI Electronics, Vol. 14, Issue 24 (2025)*  
Demonstrates that Chain-of-Thought prompting on Mistral/GPT models achieves competitive zero-shot job matching without any training data, enabling dynamic adaptation to novel job categories.

**[P6] "CareerBERT: Matching Resumes to ESCO Jobs in a Shared Embedding Space."**  
*Expert Systems with Applications, ScienceDirect (2025)*  
Maps resumes and ESCO job descriptions into a shared vector space. Enables cross-lingual job recommendation (ESCO supports 27 languages). Demonstrates that ontology-grounded embeddings outperform pure text embeddings for structured career matching.

**[P7] "Learning to Match Jobs with Resumes from Sparse Interaction."**  
*arXiv:2009.13299*  
Combines BERT representations with Graph Neural Networks for job-resume matching. Uses TF-IDF for candidate word selection, word co-occurrence graphs, and PageRank for keyword importance weighting before BERT encoding.

**[P8] "ResCall: An ATS-Oriented Resume and Job Description Matching System Using NLP-Based Skill Alignment and Accuracy Analysis."**  
*IJCT Journal (2024)*  
Proposes skill alignment-centric matching that focuses specifically on extracting skill entities and aligning them between JD and resume. Reports improved accuracy over pure keyword or embedding approaches for skill-heavy technical roles.

**[P9] "Resume Analysis Using NLP and ATS Algorithm."**  
*International Journal of Engineering Research and Science & Technology (IJERST, 2024)*  
Systematic analysis of NLP techniques for resume processing including tokenization, lemmatization, NER, and semantic similarity. Documents that contextual meaning analysis consistently outperforms bag-of-words approaches.

---

### 5.2 Algorithmic Bias in Hiring

**[P10] Gonzalez, R. et al. (2024). "Gender, Race, and Intersectional Bias in AI Resume Screening via Language Model Retrieval."**  
*Brookings Institution / University of Washington (October 2024)*  
Large-scale randomized experiment varying candidate names associated with race and gender across 550+ real resumes evaluated by three state-of-the-art LLMs:
- LLMs favored **white-associated names 85% of the time**
- Female-associated names favored only **11% of the time**
- Black male-associated names: **never favored** over white male-associated names
- Typically Black female names: preferred **67% of the time** vs. **15% for typically Black male names**

Demonstrates intersectional bias — race and gender interact non-additively in AI scoring.

**[P11] "Ethics and Discrimination in Artificial Intelligence-Enabled Recruitment Practices."**  
*Humanities and Social Sciences Communications (Nature, 2023)*  
Critical discourse analysis of marketing materials from HireVue, Retorio, and myInterview. Key findings:
- AI cannot "remove" race and gender — these are systemic structures, not removable attributes
- Systems trained on existing workforce data reproduce historical hiring discrimination
- "Culture fit" algorithms entrench exclusion by rewarding traits common in current (often homogeneous) workforces
- Bavarian Broadcasting test: wearing glasses altered personality scores from recruitment AI
- 86% of HR leaders incorporated virtual hiring tech during COVID-19 (Gartner 2020)

**[P12] "Reducing AI Bias in Recruitment and Selection: An Integrative Grounded Approach."**  
*International Journal of Human Resource Management (Taylor & Francis, 2025)*  
Proposes framework for bias mitigation in AI-driven hiring. Key recommendations:
- Diverse training data with demographic parity constraints
- Regular algorithmic audits by independent third parties
- Transparency requirements (explainable AI scores)
- Separation of AI scoring from final hiring decisions

**[P13] "Gender and Racial Bias in Automated Hiring Algorithms: A Fairness Evaluation Framework."**  
*ResearchGate (2024)*  
Develops formal fairness metrics for evaluating ATS bias. Introduces demographic parity, equalized odds, and counterfactual fairness as evaluation criteria for hiring algorithms.

**[P14] "Does AI Debias Recruitment? Race, Gender, and AI's 'Eradication of Difference'."**  
*PMC / National Library of Medicine (2022)*  
Challenges the claim that AI eliminates human bias in hiring. Argues that AI systems "perform" neutrality while embedding discrimination more deeply and obscuring it behind algorithmic opacity.

---

### 5.3 Skills Ontologies and Taxonomy Research

**[P15] ESCO v1.2 (European Commission, 2023). "European Skills, Competences, Qualifications and Occupations."**  
The EU's multilingual occupational taxonomy covering:
- **3,008 occupations**
- **13,890 skills/competencies**
- **27 official languages**
- Hierarchical structure: transversal → sector-specific → occupation-specific

ESCO relationships enable inference: if a candidate has skill A and skill B, the system can infer likely possession of related skill C. Used by CareerBERT (P6) for job-resume matching.

**[P16] O*NET 28.0 Database (U.S. Department of Labor, 2024).**  
Continuously updated occupational database covering nearly every U.S. job:
- ~1,000 occupations
- Detailed task, skill, knowledge, and ability profiles
- Work context and activity data
- Career pathway and job zone information

O*NET provides the authoritative U.S. skills taxonomy for workforce planning, ATS configuration, and job-resume matching systems. The `skills-ml` library (Workforce Data Initiative) provides Python tooling for programmatic access.

---

## 6. Open Source ATS Projects and Tools

### 6.1 Full ATS Systems

#### OpenCATS
- **URL:** https://www.opencats.org / https://github.com/opencats
- **Language:** PHP
- **Status:** Active; free and open-source
- **Features:** Full recruitment lifecycle management — candidate tracking, job orders, pipeline management, calendar integration
- **Limitation:** Resume parsing and keyword search were removed in older versions. Current versions include skill tagging as a functional alternative; full parsing being re-implemented

#### CandidATS
- **URL:** GitHub fork of OpenCATS
- **Features:** Improved code quality and UI over OpenCATS; similar core functionality

---

### 6.2 Resume Parsing and Scoring Libraries

#### Resume Matcher
- **URL:** https://resumematcher.fyi / https://github.com/srbhr/Resume-Matcher
- **Technology:** Python, SpaCy, NLTK, vector databases (Qdrant/Pinecone), semantic similarity
- **Approach:** Extracts keywords from both resume and JD; uses vector search to identify semantic keyword overlap; highlights matched and missing keywords
- **Use case:** Open-source ATS simulation tool for job seekers; also usable as a scoring backend

#### OpenResume
- **URL:** https://open-resume.com / https://github.com/xitanggg/open-resume
- **Technology:** TypeScript/React, PDF parsing
- **Features:** Resume builder + ATS readability parser; tests how well a resume parses
- **Use case:** Validates parse accuracy; identifies sections the ATS would fail to detect

#### ATS Screener (sunnypatell)
- **URL:** https://github.com/sunnypatell/ats-screener
- **Technology:** Open-source; simulates 6 enterprise ATS platforms
- **Platforms simulated:** Workday, Taleo, iCIMS, Greenhouse, Lever, SuccessFactors
- **Use case:** Resume scoring simulation with platform-specific behavioral models

---

### 6.3 NLP / ML Libraries for Job Matching

| Library | Language | Approach | Notes |
|---------|----------|----------|-------|
| `spacy` | Python | NLP: tokenization, NER, dependency parsing | Foundation for most open-source resume parsers |
| `sentence-transformers` | Python | BERT/Sentence-BERT embeddings | Cosine similarity matching between JD and resume |
| `scikit-learn` TfidfVectorizer | Python | TF-IDF vectorization + cosine_similarity | Classic baseline for resume-JD matching |
| `transformers` (HuggingFace) | Python | Full BERT/RoBERTa/GPT access | Advanced semantic matching |
| `skills-ml` | Python | O*NET skills extraction | DOL Workforce Data Initiative |
| `pyresparser` | Python | Resume field extraction | Named fields: name, email, skills, education |
| `resume-parser` | Python | spaCy-based structured extraction | GitHub topic with multiple implementations |

---

### 6.4 Skills Ontology Databases

| Resource | Coverage | Access | Notes |
|----------|----------|--------|-------|
| **O*NET** | ~1,000 US occupations, skills, tasks | Free API + bulk download | Gold standard for US workforce skills |
| **ESCO** | 3,008 occupations, 13,890 skills, 27 languages | Free API | EU standard; multilingual |
| **LinkedIn Skills Graph** | 40,000+ skills | Limited public API | Most comprehensive commercial taxonomy |
| **Lightcast (Burning Glass)** | 32,000+ skills taxonomy | Commercial | Used by major ATS vendors |
| **Skill Taxonomy (World Economic Forum)** | Future skills mapping | Public reports | Strategic workforce planning |

---

## 7. ATS Optimization: Facts vs. Myths

### 7.1 Evidence-Based Effective Tactics

| Tactic | Evidence Level | Mechanism |
|--------|---------------|-----------|
| Mirror exact keywords from JD in resume | Strong | Directly improves keyword match % for exact-match systems (Taleo) |
| Include both spelled-out and abbreviated credentials | Strong | Handles both `CPA` and `Certified Public Accountant` queries |
| Use standard section headers | Strong | Prevents section misclassification |
| Submit DOCX for older ATS (Taleo, iCIMS legacy) | Moderate | Higher parse reliability vs. complex PDFs |
| Place key skills in both Summary and Skills sections | Moderate | Section placement multiplier on some platforms |
| Use single-column layout | Moderate | Prevents column interleaving in legacy parsers |
| Quantify achievements with metrics | Moderate | Some modern ATS extract and weight numeric outcomes |
| Target 75–80%+ keyword match before submitting | Moderate | Score threshold for most competitive roles |

### 7.2 Debunked Myths

| Myth | Reality |
|------|---------|
| "White text keyword stuffing bypasses ATS" | Modern ATS render all text in a single color on the recruiter screen — hidden text is immediately visible and triggers immediate disqualification for dishonesty |
| "75% of resumes are auto-rejected by ATS" | Traces to a defunct 2013 startup; no empirical support. 92% of recruiters confirm rejections are manual |
| "ATS never reads PDF" | Standard text-based PDFs parse reliably on all modern platforms; only scanned/image PDFs fail |
| "More keywords = higher score always" | Keyword stuffing (unnatural density) is flagged as manipulation by modern semantic systems; score *decreases* |
| "ATS scores are final hiring decisions" | As of mid-2025, no major platform uses AI for automated hire/no-hire decisions; AI assists human recruiters |
| "Fancy formatting doesn't matter if keywords are right" | Formatting failures cause parsing failures that prevent keyword extraction entirely |

### 7.3 File Format Impact (Detailed)

```
Format Impact Matrix:
┌──────────────────┬────────┬─────────┬────────────────────────────┐
│ Format           │ Legacy │ Modern  │ Risk                       │
│                  │ ATS    │ ATS     │                            │
├──────────────────┼────────┼─────────┼────────────────────────────┤
│ DOCX             │  ✓✓✓   │  ✓✓✓   │ Low                        │
│ PDF (text-based) │  ✓✓    │  ✓✓✓   │ Low-Medium                 │
│ PDF (Canva/AI)   │  ✗     │  ✓-✓✓  │ High (vector text issue)   │
│ PDF (scanned)    │  ✗     │  ✗     │ Critical (image only)      │
│ TXT              │  ✓✓✓   │  ✓✓✓   │ Low (loses structure)      │
│ RTF              │  ✓✓    │  ✓✓    │ Low-Medium                 │
│ HTML             │  ✗     │  ✓✓    │ High on legacy systems     │
└──────────────────┴────────┴─────────┴────────────────────────────┘
```

### 7.4 White Text Keyword Stuffing — Detection

Multiple detection mechanisms exist in modern ATS and document review:

1. **Color extraction**: ATS extract ALL text regardless of color; colored text appears as black text in the candidate's application view
2. **Density analysis**: Text hidden in white areas creates anomalous keyword-to-visible-word density ratios
3. **Font size detection**: 1pt and 2pt font text is extracted and flagged as hidden content
4. **Recruiter visibility**: All extracted text is shown to recruiters in the application; hidden keyword lists are immediately obvious
5. **Reputation damage**: In a July 2024 survey, 100% of recruiters surveyed indicated they would disqualify and blacklist any candidate found using white text tricks

---

## 8. Anti-Bias, Fairness, and Regulatory Research

### 8.1 Documented Bias Patterns

Research consistently demonstrates that AI-powered hiring tools, including ATS with ML-based scoring, exhibit measurable bias across multiple demographic dimensions:

**Racial Bias:**
- LLMs used for resume screening favored white-associated names **85% of the time** (UW, 2024)
- Black male-associated names were **never preferred** over white male-associated names in head-to-head comparisons
- Source of bias: Training data reflecting historical hiring patterns (predominantly white, male hires) is used to train "predictive success" models

**Gender Bias:**
- Systems trained on historical data from male-dominated fields systematically downgrade female-associated signals
- Amazon famously shut down an AI recruiting tool in 2018 after discovering it penalized resumes containing the word "women's" (e.g., "women's chess club")
- Conversely, some modern systems overcorrect with pro-female bias in certain contexts (Brookings, 2024)

**Intersectional Bias:**
- Black women experience a different bias pattern than either Black men or white women — demonstrating that demographic categories interact non-additively
- Systems that appear fair on single-dimension analysis may exhibit severe intersectional bias

**"Culture Fit" as Bias Vector:**
- Algorithms that score for "culture fit" using existing employee profiles perpetuate existing demographic composition
- In machine learning: "truth equals repetition" — the system treats historical patterns as predictive, validating past discrimination as accuracy

### 8.2 Regulatory Landscape

#### United States — EEOC

The Equal Employment Opportunity Commission (EEOC) is the primary federal regulator of employment discrimination. Key points:

- **Existing law applies to AI**: Title VII (race, color, religion, sex, national origin), ADA (disability), and ADEA (age 40+) apply to AI-driven hiring tools. Employers are liable for discriminatory outcomes regardless of whether a human or algorithm made the decision.
- **Disparate impact doctrine**: If an ATS creates statistically significant disparate impact on a protected class, it constitutes unlawful discrimination even without discriminatory intent.
- **2023 guidance withdrawn**: EEOC's 2023 technical assistance documents on responsible AI use in employment selection were removed from their website following the January 2025 change in administration.
- **Federal enforcement shift**: President Trump revoked Biden's AI executive order on January 20, 2025; federal AI-in-hiring enforcement posture has weakened at the federal level.
- **Landmark litigation**: U.S. District Court (N.D. California, July 2024) allowed discrimination claims to proceed against **Workday Inc.** for its AI-driven recruitment software — the first major case directly targeting an ATS vendor.

#### State-Level Regulation (US)

- **Colorado AI Act (May 17, 2024)**: First state-level law addressing algorithmic bias; requires high-risk AI systems in employment to undergo bias impact assessments.
- **New York City Local Law 144 (2023)**: Requires bias audits for automated employment decision tools (AEDTs) and candidate notification.
- **Illinois AI Video Interview Act**: Requires disclosure and consent when AI analyzes video interviews.
- **Maryland, New Jersey, Vermont**: Have introduced or enacted similar legislation.

#### EU AI Act (In Force August 2024)

The EU AI Act classifies AI systems used in hiring as **high-risk AI systems** and imposes strict requirements:

**Prohibited Practices (effective February 2, 2025):**
- Manipulative or deceptive AI hiring practices
- Predictive "social scoring" systems
- AI that infers sensitive traits (political views, religion, sexual orientation) from candidate data
- Emotion recognition in video interview screening

**High-Risk ATS Requirements (effective August 2026):**
- Designed to avoid bias and discrimination
- Must not disproportionately favor candidates from certain demographics
- Mandatory conformity assessments and technical documentation
- Human oversight requirements — AI cannot be the sole decision-maker
- Transparency obligations — candidates must be informed when AI is used
- Data governance requirements for training data

**Compliance timeline:**
- February 2, 2025: Prohibited practices ban in effect
- August 2, 2025: General-purpose AI rules
- August 2, 2026: Core high-risk AI requirements enforceable

### 8.3 Blind Screening Approaches

Research-supported de-biasing techniques for ATS:

| Technique | Description | Effectiveness |
|-----------|-------------|---------------|
| Name anonymization | Remove candidate names before scoring | Reduces name-based bias; doesn't address all bias vectors |
| Demographic data removal | Strip gender, age, graduation year signals | Partially effective; many proxies remain (HBCUs, sororities/fraternities) |
| Structured scorecards (Greenhouse model) | Standardized evaluation criteria applied equally | High effectiveness for interview stage |
| Skills-based assessments | Replace or supplement resume screening with standardized skills tests | Reduces credential bias; preferred by skills-first hiring advocates |
| Algorithmic auditing | Regular statistical analysis of hiring outcomes by demographic group | Detective control; requires disparate impact monitoring |
| Diverse training data | Train ML models on demographically balanced historical data | Most fundamental fix but requires historical diversity that often doesn't exist |

---

## 9. Current Limitations and Future Directions

### 9.1 Why ATS Fails Qualified Candidates

Despite the debunking of the "75% rejection" myth, quantified evidence confirms ATS systems have real failure modes:

- **88% of companies** screen out qualified candidates due to keyword mismatch (Harvard Business School / Accenture, "Dismissed" report)
- **27 million Americans** estimated to be systematically filtered from qualifying roles annually
- **43% of resumes with parsing errors** are rejected before human review
- **57% of ATS rejections** are due to genuine qualification gaps; **43% are parsing, formatting, or filter failures** — meaning nearly half of all rejections may be false negatives

**Root causes:**
1. Recruiters configure knockout filters too aggressively (e.g., "5+ years required" for a role that could work with 3 years)
2. Exact-match systems penalize valid terminology variations
3. ATS parsing failures create phantom disqualifications
4. Legacy systems (Taleo, older iCIMS) lack semantic capabilities that modern NLP provides
5. Job descriptions are written inconsistently, creating arbitrary keyword requirements

### 9.2 Semantic and Vector-Based Improvements

The transition from keyword matching to semantic matching is the most significant current development:

**TF-IDF → BERT → LLM pipeline evolution:**
```
Generation 1 (2000s–2015): Boolean search + exact keyword matching
  └─ TF-IDF similarity
  └─ Manual recruiter Boolean queries

Generation 2 (2015–2020): ML-enhanced keyword matching
  └─ Word2Vec / GloVe embeddings
  └─ Fuzzy matching
  └─ Basic NER for skill extraction

Generation 3 (2020–2024): Transformer-based semantic matching
  └─ BERT / RoBERTa / DistilBERT embeddings
  └─ Sentence-BERT for semantic similarity
  └─ Fine-tuned domain models (CareerBERT, JobBERT)

Generation 4 (2024+): LLM-native matching
  └─ GPT-4 / Claude / Gemini for zero-shot matching
  └─ Chain-of-Thought resume evaluation
  └─ Explainable AI scoring (SmartRecruiters Winston)
  └─ Multimodal assessment (video, text, assessment integration)
```

**Vector embedding approach for ATS:**
```python
# Modern semantic ATS scoring pseudocode
from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np

model = SentenceTransformer('all-mpnet-base-v2')

def semantic_ats_score(resume_sections: dict, jd_requirements: dict) -> dict:
    scores = {}
    
    # Encode sections
    resume_skills_vec = model.encode(resume_sections['skills'])
    resume_exp_vec   = model.encode(resume_sections['experience'])
    jd_required_vec  = model.encode(jd_requirements['required'])
    jd_preferred_vec = model.encode(jd_requirements['preferred'])
    
    # Weighted scoring
    required_match  = float(cosine_similarity([resume_skills_vec], [jd_required_vec]))
    preferred_match = float(cosine_similarity([resume_exp_vec],  [jd_preferred_vec]))
    
    # Apply weights (required = 3x preferred)
    weighted_score = (required_match * 3.0 + preferred_match * 1.0) / 4.0
    
    scores['semantic_match']  = round(weighted_score * 100, 1)
    scores['required_match']  = round(required_match  * 100, 1)
    scores['preferred_match'] = round(preferred_match * 100, 1)
    
    return scores
```

### 9.3 Skills-First Hiring

A significant industry trend is the shift from credential-based (degree, job title tenure) to skills-based hiring:

- **85% of companies** claim to use skills-based hiring in 2025 (TestGorilla State of Skills-Based Hiring, 2025)
- **Reality gap:** Only **0.14% of hires** are actually affected by degree requirement removal — the gap between policy announcements and practice is enormous
- Skills testing as a hiring stage is growing: standardized assessments (HackerRank, Codility for engineering; TestGorilla for general skills) are being integrated into ATS pipelines
- ATS platforms are integrating skills assessment scores directly into candidate ranking

**Implication for scoring engines:** Future-proof ATS scoring should weight demonstrated skills (assessment scores, project evidence, portfolio work) alongside keyword matching.

### 9.4 LLM-Based ATS Parsing and Scoring

The 2024–2025 period has seen rapid LLM integration into ATS:

**Workday + HiredScore (acquired Q1 2024):** AI-powered talent orchestration; matches candidates across roles, surfaces internal mobility candidates, ranks based on predicted success patterns.

**SmartRecruiters Winston Match:** Explainable AI scoring with natural language justification for each score.

**arXiv:2504.02870v1 — "AI Hiring with LLMs: A Context-Aware and Explainable Multi-Agent Framework for Resume Screening" (April 2025):**  
Proposes multi-agent LLM framework where specialized agents handle: (1) resume parsing, (2) JD requirement extraction, (3) candidate-role matching, (4) bias checking, (5) score explanation. Each agent can be audited independently.

**Zero-shot matching (MDPI, 2025):** GPT-4 and Mistral achieve competitive matching accuracy without any role-specific training data, enabling ATS to handle novel job categories that weren't in training data.

**Key limitation:** LLM-based scoring at scale is computationally expensive. Enterprise ATS processing 10,000+ applications per day cannot afford GPT-4-level inference per application. Current practice is hybrid: fast keyword/BERT scoring for initial ranking, with LLM evaluation reserved for top-ranked shortlists.

---

## 10. Key Statistics Summary

| Metric | Value | Source |
|--------|-------|--------|
| Fortune 500 companies using ATS | 98% | Jobscan, 2024 |
| ATS market size (2024) | USD 1.79B | IMARC Group |
| ATS market size projected (2033) | USD 4.05B | IMARC Group |
| iCIMS market share (ATS) | 10.7% | AppsRunTheWorld |
| ATS present on Fortune 500 career sites | 97.8% | Jobscan, 2025 |
| Companies where ATS screens out qualified candidates | 88% | Harvard/Accenture "Dismissed" |
| Americans systematically filtered from qualifying roles | ~27 million | Harvard/Accenture "Dismissed" |
| False-negative ATS rejections (parsing/filter failures) | 43% of all rejections | Industry analysis |
| Recruiters confirming auto-reject is NOT standard practice | 92% | Survey data |
| LLM bias study: white names favored | 85% of trials | UW/Brookings, 2024 |
| LLM bias study: Black male names never preferred | 0% | UW/Brookings, 2024 |
| Resume2Vec improvement over conventional ATS (nDCG) | +15.85% | MDPI Electronics, 2025 |
| TF-IDF + cosine similarity F1 score for resume ranking | 0.80 | JETIR, 2023 |
| BERT resume section classification accuracy | 72.77% | arXiv:1910.03089 |
| Companies using skills-based hiring (claimed) | 85% | TestGorilla, 2025 |
| Hires actually affected by degree requirement removal | 0.14% | Interview Guys analysis |
| AI hiring tool adoption increase during COVID (HR leaders) | 86% incorporated virtual hiring AI | Gartner, 2020 |
| Required vs. preferred keyword weight ratio (typical) | 3:1 | 22Skills, industry docs |

---

## 11. References and Sources

### Academic Papers
1. Bharadwaj et al. (2019). *End-to-End Resume Parsing Using BERT.* arXiv:1910.03089. https://arxiv.org/pdf/1910.03089
2. *Smart-Hiring: An Explainable End-to-End Pipeline for CV Information Extraction and Job Matching.* arXiv:2511.02537v1. https://arxiv.org/html/2511.02537v1
3. *Resume2Vec: Transforming ATS with Intelligent Resume Embeddings.* MDPI Electronics, Feb 2025. https://www.mdpi.com/2079-9292/14/4/794
4. *Zero-Shot Resume–Job Matching with LLMs via Structured Prompting.* MDPI Electronics, 2025. https://www.mdpi.com/2079-9292/14/24/4960
5. *CareerBERT: Matching Resumes to ESCO Jobs.* Expert Systems with Applications, 2025. https://www.sciencedirect.com/science/article/pii/S0957417425006657
6. *Learning to Match Jobs with Resumes from Sparse Interaction.* arXiv:2009.13299. https://arxiv.org/pdf/2009.13299
7. *AI Hiring with LLMs: A Multi-Agent Framework.* arXiv:2504.02870v1. https://arxiv.org/html/2504.02870v1
8. *Resume Ranking with TF-IDF, Cosine Similarity and NER.* ResearchGate, 2024. https://www.researchgate.net/publication/391002721
9. *Resume Analysis Using NLP and ATS Algorithm.* IJERST, 2024. https://ijerst.org/index.php/ijerst/article/view/2225

### Bias and Fairness Research
10. Gonzalez et al. (2024). *Gender, Race, and Intersectional Bias in AI Resume Screening.* Brookings Institution. https://www.brookings.edu/articles/gender-race-and-intersectional-bias-in-ai-resume-screening-via-language-model-retrieval/
11. *AI tools show biases in ranking job applicants' names.* University of Washington (Oct 2024). https://www.washington.edu/news/2024/10/31/ai-bias-resume-screening-race-gender/
12. *Ethics and Discrimination in AI-Enabled Recruitment Practices.* Nature / Humanities and Social Sciences Communications, 2023. https://www.nature.com/articles/s41599-023-02079-x
13. *Does AI Debias Recruitment?* PMC / NLM, 2022. https://pmc.ncbi.nlm.nih.gov/articles/PMC9550152/
14. *Reducing AI Bias in Recruitment and Selection.* Int'l Journal of HRM, Taylor & Francis, 2025. https://www.tandfonline.com/doi/full/10.1080/09585192.2025.2480617
15. *Bias in AI-Driven HRM Systems.* ScienceDirect, 2025. https://www.sciencedirect.com/science/article/pii/S2590291125008113
16. *Automating Discrimination: AI Hiring Practices and Gender Inequality.* Cardozo Law Review. https://www.cardozolawreview.com/automating-discrimination-ai-hiring-practices-and-gender-inequality/

### Regulatory Sources
17. EEOC. *What is the EEOC's Role in AI?* April 2024. https://www.eeoc.gov/sites/default/files/2024-04/20240429_What%20is%20the%20EEOCs%20role%20in%20AI.pdf
18. *Recruiting Under the EU AI Act.* HeroHunt, 2025. https://www.herohunt.ai/blog/recruiting-under-the-eu-ai-act-impact-on-hiring/
19. *EU AI Act and Its Impact on Recruitment.* Carv, 2025. https://www.carv.com/blog/the-eu-ai-act-and-its-impact-on-recruitment
20. *Regulation by EEOC and States of Algorithmic Bias.* American Bar Association, 2024–2025. https://www.americanbar.org/groups/business_law/resources/business-lawyer/2024-2025-winter/eeoc-states-regulation-algorithmic-bias-high-risk/

### Industry Research and Platform Documentation
21. *How ATS Software Actually Works.* 22Skills. https://www.22skills.com/blog/how-ats-software-works
22. *Taleo: 4 Ways the Most Popular ATS Rates Your Resume.* Jobscan. https://www.jobscan.co/blog/taleo-popular-ats-ranks-job-applications/
23. *Greenhouse ATS Scorecard Overview.* Greenhouse Support. https://support.greenhouse.io/hc/en-us/articles/4414777492891-Scorecard-overview
24. *What is Resume Parsing and How ATS Reads a Resume.* Workable. https://resources.workable.com/stories-and-insights/how-ATS-reads-resumes
25. *Workday to Acquire HiredScore.* Josh Bersin, 2024. https://joshbersin.com/2024/03/workday-to-acquire-hiredscore-a-potential-shakeup-in-hr-technology/
26. *ATS Statistics 2026: The '75% Rejection' Stat Is Fake.* ResumeAdapter. https://www.resumeadapter.com/ats-statistics
27. *ATS Market Size and Share.* IMARC Group. https://www.imarcgroup.com/applicant-tracking-system-market
28. *Top 10 ATS Vendors Market Size 2024–2029.* AppsRunTheWorld. https://www.appsruntheworld.com/top-10-hcm-software-vendors-in-applicant-tracking-market-segment/
29. *State of Skills-Based Hiring 2025.* TestGorilla. https://www.testgorilla.com/skills-based-hiring/state-of-skills-based-hiring-2025/
30. *The State of Skills-Based Hiring in 2025.* The Interview Guys. https://blog.theinterviewguys.com/the-state-of-skills-based-hiring/
31. *White Fonting: What It Is and How Employers Should Respond.* Cangrade. https://www.cangrade.com/blog/talent-acquisition/white-fonting-what-it-is-why-its-risky-and-how-employers-should-respond/
32. *ATS Candidate Advanced Search with Keywords.* Oracle Taleo 21c Documentation. https://docs.oracle.com/en/cloud/saas/taleo-enterprise/21c/otrcg/c-advancedsearchkeywords.html
33. *Job-Candidate Matching using ESCO Ontology.* ResearchGate, 2020. https://www.researchgate.net/publication/339275831_Job-Candidate_Matching_using_ESCO_Ontology
34. *O*NET Database.* O*NET Resource Center. https://www.onetcenter.org/database.html
35. *ATS Screener (Open Source).* GitHub. https://github.com/sunnypatell/ats-screener
36. *Resume Matcher (Open Source).* https://resumematcher.fyi
37. *OpenResume (Open Source).* https://github.com/xitanggg/open-resume
38. *OpenCATS ATS.* https://www.opencats.org/

---

*Document compiled April 2026 from primary web sources, academic papers (arXiv, MDPI, Nature, ScienceDirect, PMC), regulatory filings, and open-source project documentation. Statistics should be verified against primary sources before use in production systems.*
