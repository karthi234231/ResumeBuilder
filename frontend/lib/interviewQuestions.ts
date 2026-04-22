const PRACTICED_KEY = "resumeforge-interview-practiced";

export type QuestionCategory = "behavioral" | "technical" | "situational" | "role-specific";
export type Difficulty = "easy" | "medium" | "hard";

export interface InterviewQuestion {
  id: string;
  category: QuestionCategory;
  difficulty: Difficulty;
  question: string;
  starHint?: string; // STAR method hint
  tags: string[];
}

const BEHAVIORAL_QUESTIONS: Omit<InterviewQuestion, "id">[] = [
  {
    category: "behavioral",
    difficulty: "easy",
    question: "Tell me about yourself and your background.",
    starHint: "Situation: current role/studies → Task: your goal → Action: key achievements → Result: where you are now",
    tags: ["intro", "all roles"],
  },
  {
    category: "behavioral",
    difficulty: "medium",
    question: "Tell me about a time you faced a significant challenge at work. How did you handle it?",
    starHint: "Describe the specific challenge, your role, steps you took, and measurable outcome.",
    tags: ["problem-solving", "all roles"],
  },
  {
    category: "behavioral",
    difficulty: "medium",
    question: "Describe a situation where you had to work with a difficult teammate. What did you do?",
    starHint: "Focus on actions YOU took, not blaming the other person. End with a positive result.",
    tags: ["teamwork", "conflict"],
  },
  {
    category: "behavioral",
    difficulty: "medium",
    question: "Give an example of a time you showed initiative or went beyond what was required.",
    starHint: "Pick something specific with a measurable impact (saved X hours, improved Y by Z%).",
    tags: ["initiative", "leadership"],
  },
  {
    category: "behavioral",
    difficulty: "hard",
    question: "Tell me about a time you failed. What did you learn?",
    starHint: "Be honest about the failure. Emphasize learning and what you'd do differently.",
    tags: ["failure", "growth"],
  },
  {
    category: "behavioral",
    difficulty: "medium",
    question: "Describe a time you had to manage multiple priorities simultaneously.",
    starHint: "Show your prioritization framework (urgent vs important, stakeholder alignment).",
    tags: ["time-management", "prioritization"],
  },
  {
    category: "behavioral",
    difficulty: "easy",
    question: "Why are you interested in this role and this company?",
    starHint: "Research the company's mission, product, and culture. Connect to your personal goals.",
    tags: ["motivation", "culture-fit"],
  },
  {
    category: "behavioral",
    difficulty: "hard",
    question: "Tell me about a time you had to influence someone without formal authority.",
    starHint: "Show stakeholder management and persuasion skills. Use data to make your case.",
    tags: ["leadership", "influence"],
  },
];

const SITUATIONAL_QUESTIONS: Omit<InterviewQuestion, "id">[] = [
  {
    category: "situational",
    difficulty: "medium",
    question: "If you discovered a critical bug in production 30 minutes before a major demo, what would you do?",
    starHint: "Show: triage → communicate → decide (rollback vs fix) → prevent future occurrence.",
    tags: ["crisis", "engineering"],
  },
  {
    category: "situational",
    difficulty: "medium",
    question: "Your manager gives you a deadline that you believe is unrealistic. How do you handle it?",
    starHint: "Show proactive communication, data-backed estimation, and negotiation skills.",
    tags: ["communication", "project management"],
  },
  {
    category: "situational",
    difficulty: "hard",
    question: "You're asked to deliver a project you think is technically wrong. What do you do?",
    starHint: "Show: raise concerns with data → propose alternative → align → execute if overruled.",
    tags: ["technical judgment", "leadership"],
  },
  {
    category: "situational",
    difficulty: "easy",
    question: "How would you onboard yourself to a large, unfamiliar codebase?",
    starHint: "Show structured approach: docs → architecture → high-traffic paths → small PRs → mentorship.",
    tags: ["engineering", "learning"],
  },
  {
    category: "situational",
    difficulty: "medium",
    question: "Two stakeholders give you conflicting requirements. How do you resolve it?",
    starHint: "Show: identify business goals → facilitate discussion → document decision → ship.",
    tags: ["stakeholder", "product"],
  },
];

const TECHNICAL_QUESTIONS: Omit<InterviewQuestion, "id">[] = [
  {
    category: "technical",
    difficulty: "medium",
    question: "Explain the difference between SQL and NoSQL databases. When would you use each?",
    tags: ["database", "system design"],
  },
  {
    category: "technical",
    difficulty: "hard",
    question: "How would you design a URL shortener like bit.ly? Walk me through the architecture.",
    starHint: "Cover: API design → hashing → DB choice → caching → scaling → analytics.",
    tags: ["system design", "backend"],
  },
  {
    category: "technical",
    difficulty: "medium",
    question: "What is the difference between process and thread? How does Node.js handle concurrency?",
    tags: ["backend", "concurrency"],
  },
  {
    category: "technical",
    difficulty: "easy",
    question: "What is the time/space complexity of your most-used data structures (Array, HashMap, Tree)?",
    tags: ["DSA", "algorithms"],
  },
  {
    category: "technical",
    difficulty: "hard",
    question: "How would you design a distributed rate limiter?",
    starHint: "Cover: token bucket vs sliding window → Redis → consistency → failure modes.",
    tags: ["system design", "distributed systems"],
  },
  {
    category: "technical",
    difficulty: "medium",
    question: "Explain how React's virtual DOM works and when reconciliation is triggered.",
    tags: ["frontend", "React"],
  },
  {
    category: "technical",
    difficulty: "medium",
    question: "What is REST vs GraphQL? What are the trade-offs?",
    tags: ["API design", "backend"],
  },
  {
    category: "technical",
    difficulty: "easy",
    question: "What is a deadlock? How would you prevent it in a multi-threaded system?",
    tags: ["concurrency", "OS"],
  },
];

let _allQuestions: InterviewQuestion[] | null = null;

function buildQuestions(): InterviewQuestion[] {
  const all = [
    ...BEHAVIORAL_QUESTIONS,
    ...SITUATIONAL_QUESTIONS,
    ...TECHNICAL_QUESTIONS,
  ];
  return all.map((q, i) => ({ ...q, id: `q_${i}` }));
}

export function getAllQuestions(): InterviewQuestion[] {
  if (!_allQuestions) _allQuestions = buildQuestions();
  return _allQuestions;
}

export function getQuestionsByCategory(cat: QuestionCategory): InterviewQuestion[] {
  return getAllQuestions().filter((q) => q.category === cat);
}

export function getQuestionsByDifficulty(diff: Difficulty): InterviewQuestion[] {
  return getAllQuestions().filter((q) => q.difficulty === diff);
}

export function getPracticedIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(PRACTICED_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function markPracticed(id: string, practiced: boolean): void {
  if (typeof window === "undefined") return;
  const ids = getPracticedIds();
  if (practiced) ids.add(id);
  else ids.delete(id);
  localStorage.setItem(PRACTICED_KEY, JSON.stringify([...ids]));
}

export function clearPracticed(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(PRACTICED_KEY);
}
