export interface RoleProfile {
  id: string;
  title: string;
  icon: string;
  required: string[];
  niceToHave: string[];
  resources: Array<{ label: string; url: string }>;
}

export const ROLE_PROFILES: RoleProfile[] = [
  {
    id: "backend",
    title: "Backend Engineer",
    icon: "⚙️",
    required: ["Python", "Java", "Node.js", "REST APIs", "SQL", "PostgreSQL", "Docker", "Git"],
    niceToHave: ["Kubernetes", "Redis", "gRPC", "GraphQL", "AWS", "Kafka", "Microservices"],
    resources: [
      { label: "Backend Roadmap", url: "https://roadmap.sh/backend" },
      { label: "System Design Primer", url: "https://github.com/donnemartin/system-design-primer" },
    ],
  },
  {
    id: "frontend",
    title: "Frontend Engineer",
    icon: "🎨",
    required: ["JavaScript", "TypeScript", "React", "HTML", "CSS", "Git", "REST APIs"],
    niceToHave: ["Next.js", "Vue", "Tailwind CSS", "Webpack", "Testing Library", "Figma", "GraphQL"],
    resources: [
      { label: "Frontend Roadmap", url: "https://roadmap.sh/frontend" },
      { label: "React Docs", url: "https://react.dev" },
    ],
  },
  {
    id: "fullstack",
    title: "Full-Stack Engineer",
    icon: "🔄",
    required: ["JavaScript", "TypeScript", "React", "Node.js", "SQL", "REST APIs", "Git", "Docker"],
    niceToHave: ["Next.js", "PostgreSQL", "Redis", "AWS", "GraphQL", "Kubernetes", "CI/CD"],
    resources: [
      { label: "Full Stack Roadmap", url: "https://roadmap.sh/full-stack" },
    ],
  },
  {
    id: "ml",
    title: "ML / AI Engineer",
    icon: "🤖",
    required: ["Python", "Machine Learning", "TensorFlow", "PyTorch", "NumPy", "Pandas", "Scikit-learn", "SQL"],
    niceToHave: ["LLMs", "Transformers", "MLOps", "Spark", "Kubernetes", "AWS SageMaker", "CUDA"],
    resources: [
      { label: "ML Roadmap", url: "https://roadmap.sh/ai-data-scientist" },
      { label: "Hugging Face", url: "https://huggingface.co/learn" },
    ],
  },
  {
    id: "devops",
    title: "DevOps / SRE",
    icon: "🚀",
    required: ["Docker", "Kubernetes", "CI/CD", "Linux", "AWS", "Terraform", "Git", "Bash"],
    niceToHave: ["Ansible", "Prometheus", "Grafana", "GCP", "Azure", "Helm", "ArgoCD", "Jenkins"],
    resources: [
      { label: "DevOps Roadmap", url: "https://roadmap.sh/devops" },
    ],
  },
  {
    id: "data",
    title: "Data Engineer",
    icon: "📊",
    required: ["Python", "SQL", "Spark", "Airflow", "Data Warehousing", "ETL", "AWS", "PostgreSQL"],
    niceToHave: ["dbt", "Kafka", "Snowflake", "BigQuery", "Databricks", "Hadoop", "Redshift"],
    resources: [
      { label: "Data Engineering Roadmap", url: "https://roadmap.sh/data-engineer" },
    ],
  },
  {
    id: "android",
    title: "Android Engineer",
    icon: "📱",
    required: ["Kotlin", "Java", "Android SDK", "Jetpack Compose", "REST APIs", "Git", "Room", "MVVM"],
    niceToHave: ["Firebase", "Coroutines", "Dagger/Hilt", "Retrofit", "Unit Testing", "CI/CD"],
    resources: [
      { label: "Android Roadmap", url: "https://roadmap.sh/android" },
    ],
  },
  {
    id: "ios",
    title: "iOS Engineer",
    icon: "🍎",
    required: ["Swift", "SwiftUI", "UIKit", "Xcode", "REST APIs", "Git", "Core Data"],
    niceToHave: ["Combine", "RxSwift", "Firebase", "CI/CD", "TestFlight", "Instruments"],
    resources: [
      { label: "iOS Roadmap", url: "https://roadmap.sh/ios" },
    ],
  },
  {
    id: "cybersecurity",
    title: "Cybersecurity Engineer",
    icon: "🛡️",
    required: ["Network Security", "Linux", "Python", "Penetration Testing", "SIEM", "Firewalls", "Incident Response"],
    niceToHave: ["CISSP", "CEH", "AWS Security", "SAST/DAST", "Splunk", "Burp Suite", "Metasploit"],
    resources: [
      { label: "Cybersecurity Roadmap", url: "https://roadmap.sh/cyber-security" },
    ],
  },
  {
    id: "product",
    title: "Product Manager",
    icon: "📋",
    required: ["Product Strategy", "Roadmap Planning", "User Research", "Agile", "Jira", "Data Analysis", "Stakeholder Management"],
    niceToHave: ["SQL", "A/B Testing", "Figma", "OKRs", "JIRA", "Confluence", "Mixpanel", "Amplitude"],
    resources: [
      { label: "Product Roadmap", url: "https://roadmap.sh/product-manager" },
    ],
  },
];

export interface GapAnalysis {
  roleId: string;
  roleTitle: string;
  readinessScore: number; // 0–100
  matched: string[];
  missingRequired: string[];
  missingNiceToHave: string[];
}

export function analyzeSkillGap(
  userSkills: string[],
  roleId: string
): GapAnalysis {
  const role = ROLE_PROFILES.find((r) => r.id === roleId);
  if (!role) throw new Error(`Unknown roleId: ${roleId}`);

  const normalizedUser = userSkills.map((s) => s.toLowerCase().trim());

  const normalize = (s: string) => s.toLowerCase().trim();

  const matched = role.required.filter((s) =>
    normalizedUser.some(
      (u) =>
        u === normalize(s) ||
        u.includes(normalize(s)) ||
        normalize(s).includes(u)
    )
  );

  const missingRequired = role.required.filter((s) => !matched.includes(s));

  const missingNiceToHave = role.niceToHave.filter(
    (s) =>
      !normalizedUser.some(
        (u) =>
          u === normalize(s) ||
          u.includes(normalize(s)) ||
          normalize(s).includes(u)
      )
  );

  const readinessScore =
    role.required.length === 0
      ? 100
      : Math.round((matched.length / role.required.length) * 100);

  return {
    roleId: role.id,
    roleTitle: role.title,
    readinessScore,
    matched,
    missingRequired,
    missingNiceToHave,
  };
}
