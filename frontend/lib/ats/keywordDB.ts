export type TargetRole =
  | "software-engineer"
  | "backend-developer"
  | "frontend-developer"
  | "fullstack-developer"
  | "data-scientist"
  | "data-analyst"
  | "devops-engineer"
  | "mobile-developer"
  | "qa-engineer"
  | "product-manager"
  | "fresher";

interface RoleKeywords {
  critical: string[];
  important: string[];
  bonus: string[];
}

export const KEYWORD_DB: Record<TargetRole, RoleKeywords> = {
  "software-engineer": {
    critical: ["REST API", "microservices", "Git", "SQL", "unit testing", "CI/CD", "Agile", "object-oriented"],
    important: ["Docker", "Kubernetes", "AWS", "Redis", "PostgreSQL", "system design", "code review", "Spring Boot", "Java", "Python"],
    bonus: ["TypeScript", "GraphQL", "gRPC", "Terraform", "observability", "distributed systems", "load balancing", "caching"],
  },
  "backend-developer": {
    critical: ["REST API", "Java", "Python", "SQL", "Git", "microservices", "authentication", "database"],
    important: ["Spring Boot", "FastAPI", "Node.js", "PostgreSQL", "MySQL", "Redis", "Docker", "unit testing", "CI/CD", "JWT"],
    bonus: ["Kafka", "RabbitMQ", "gRPC", "GraphQL", "caching strategies", "event-driven", "SOLID principles", "design patterns"],
  },
  "frontend-developer": {
    critical: ["React", "JavaScript", "TypeScript", "HTML", "CSS", "Git", "responsive design", "REST API"],
    important: ["Next.js", "Redux", "Tailwind", "webpack", "performance optimization", "Jest", "accessibility", "cross-browser"],
    bonus: ["Vue.js", "GraphQL", "WebSockets", "PWA", "micro-frontends", "Storybook", "Figma", "animations"],
  },
  "fullstack-developer": {
    critical: ["React", "Node.js", "SQL", "REST API", "Git", "JavaScript", "TypeScript", "database"],
    important: ["Next.js", "PostgreSQL", "Docker", "AWS", "MongoDB", "Redis", "CI/CD", "authentication", "API design"],
    bonus: ["GraphQL", "Kubernetes", "microservices", "WebSockets", "Terraform", "system design"],
  },
  "data-scientist": {
    critical: ["Python", "machine learning", "SQL", "pandas", "NumPy", "scikit-learn", "statistics", "data analysis"],
    important: ["TensorFlow", "PyTorch", "feature engineering", "model deployment", "A/B testing", "Jupyter", "matplotlib", "seaborn"],
    bonus: ["MLflow", "Spark", "Databricks", "LLM", "NLP", "computer vision", "Airflow", "deep learning", "transformers"],
  },
  "data-analyst": {
    critical: ["SQL", "Excel", "Python", "data visualization", "dashboard", "reporting", "Tableau", "Power BI"],
    important: ["pandas", "statistics", "A/B testing", "KPI", "business intelligence", "ETL", "data cleaning", "storytelling"],
    bonus: ["R", "Looker", "dbt", "Redshift", "BigQuery", "predictive analytics", "cohort analysis", "funnel analysis"],
  },
  "devops-engineer": {
    critical: ["CI/CD", "Docker", "Kubernetes", "AWS", "Linux", "infrastructure as code", "monitoring", "Git"],
    important: ["Terraform", "Jenkins", "GitLab CI", "Prometheus", "Grafana", "Helm", "Ansible", "bash scripting", "networking"],
    bonus: ["eBPF", "service mesh", "Istio", "cost optimization", "SRE", "chaos engineering", "ArgoCD", "Vault"],
  },
  "mobile-developer": {
    critical: ["Android", "iOS", "React Native", "Flutter", "Git", "REST API", "mobile UI", "debugging"],
    important: ["Kotlin", "Swift", "Firebase", "push notifications", "offline storage", "performance", "App Store", "Google Play"],
    bonus: ["Jetpack Compose", "SwiftUI", "deep linking", "in-app purchases", "analytics", "crash reporting", "A/B testing"],
  },
  "qa-engineer": {
    critical: ["test automation", "Selenium", "JIRA", "manual testing", "test cases", "bug reporting", "regression testing", "Agile"],
    important: ["Cypress", "Playwright", "API testing", "Postman", "performance testing", "CI/CD", "test planning", "SDLC"],
    bonus: ["JMeter", "k6", "security testing", "mobile testing", "accessibility testing", "BDD", "Cucumber", "test strategy"],
  },
  "product-manager": {
    critical: ["product roadmap", "stakeholders", "user stories", "KPIs", "OKRs", "Agile", "Jira", "PRD"],
    important: ["user research", "A/B testing", "product strategy", "cross-functional", "go-to-market", "metrics", "prioritization"],
    bonus: ["SQL", "Figma", "NPS", "churn", "retention", "funnel analysis", "competitive analysis", "product analytics"],
  },
  "fresher": {
    critical: ["Git", "SQL", "internship", "project", "team", "learning", "problem solving"],
    important: ["Java", "Python", "JavaScript", "data structures", "algorithms", "HTML", "CSS", "communication"],
    bonus: ["competitive programming", "open source", "hackathon", "certification", "LeetCode", "GitHub", "portfolio"],
  },
};

export const ROLE_LABELS: Record<TargetRole, string> = {
  "software-engineer":  "Software Engineer",
  "backend-developer":  "Backend Developer",
  "frontend-developer": "Frontend Developer",
  "fullstack-developer":"Full Stack Developer",
  "data-scientist":     "Data Scientist",
  "data-analyst":       "Data Analyst",
  "devops-engineer":    "DevOps Engineer",
  "mobile-developer":   "Mobile Developer",
  "qa-engineer":        "QA Engineer",
  "product-manager":    "Product Manager",
  "fresher":            "Fresher / Entry Level",
};

/** Returns all keywords (critical + important) missing from the resume text. */
export function getMissingKeywords(
  resumeText: string,
  role: TargetRole
): { critical: string[]; important: string[] } {
  const lower = resumeText.toLowerCase();
  const db = KEYWORD_DB[role];

  const missing = (list: string[]) =>
    list.filter((kw) => !lower.includes(kw.toLowerCase()));

  return {
    critical:  missing(db.critical),
    important: missing(db.important).slice(0, 8), // cap display
  };
}

/**
 * Weighted keyword match score using 3:1:0.5 (critical:important:bonus) ratio.
 * Based on ATS research §2.7 — required keywords carry 3× the weight of preferred.
 */
export function getKeywordMatchScore(resumeText: string, role: TargetRole): number {
  const lower = resumeText.toLowerCase();
  const db = KEYWORD_DB[role];

  const critFound  = db.critical.filter((kw) => lower.includes(kw.toLowerCase())).length;
  const impFound   = db.important.filter((kw) => lower.includes(kw.toLowerCase())).length;
  const bonusFound = db.bonus.filter((kw) => lower.includes(kw.toLowerCase())).length;

  const maxScore = db.critical.length * 3 + db.important.length * 1 + db.bonus.length * 0.5;
  const gotScore = critFound * 3 + impFound * 1 + bonusFound * 0.5;

  return maxScore === 0 ? 0 : Math.round((gotScore / maxScore) * 100);
}

export interface DetailedKeywordMatch {
  criticalFound: number;
  criticalTotal: number;
  importantFound: number;
  importantTotal: number;
  bonusFound: number;
  bonusTotal: number;
  weightedScore: number;
  missingCritical: string[];
  missingImportant: string[];
}

/**
 * Returns per-tier keyword counts and weighted score — used in ATSScorecard breakdown.
 */
export function getDetailedKeywordMatch(resumeText: string, role: TargetRole): DetailedKeywordMatch {
  const lower = resumeText.toLowerCase();
  const db = KEYWORD_DB[role];

  const criticalFound  = db.critical.filter((kw) => lower.includes(kw.toLowerCase())).length;
  const importantFound = db.important.filter((kw) => lower.includes(kw.toLowerCase())).length;
  const bonusFound     = db.bonus.filter((kw) => lower.includes(kw.toLowerCase())).length;

  const maxScore = db.critical.length * 3 + db.important.length * 1 + db.bonus.length * 0.5;
  const gotScore = criticalFound * 3 + importantFound * 1 + bonusFound * 0.5;

  return {
    criticalFound,
    criticalTotal:  db.critical.length,
    importantFound,
    importantTotal: db.important.length,
    bonusFound,
    bonusTotal:     db.bonus.length,
    weightedScore:  maxScore === 0 ? 0 : Math.round((gotScore / maxScore) * 100),
    missingCritical:  db.critical.filter((kw) => !lower.includes(kw.toLowerCase())),
    missingImportant: db.important.filter((kw) => !lower.includes(kw.toLowerCase())),
  };
}
