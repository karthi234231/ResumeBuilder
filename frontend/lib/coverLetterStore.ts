import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CoverLetterData {
  senderName: string;
  senderEmail: string;
  senderPhone: string;
  senderLocation: string;
  recipientName: string;
  recipientTitle: string;
  companyName: string;
  companyLocation: string;
  jobTitle: string;
  date: string;
  salutation: string;
  openingParagraph: string;
  bodyParagraph1: string;
  bodyParagraph2: string;
  closingParagraph: string;
  signOff: string;
  accentColor: string;
  fontFamily: string;
  template: "modern" | "classic" | "minimal";
}

const defaultData: CoverLetterData = {
  senderName: "",
  senderEmail: "",
  senderPhone: "",
  senderLocation: "",
  recipientName: "",
  recipientTitle: "Hiring Manager",
  companyName: "",
  companyLocation: "",
  jobTitle: "",
  date: new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }),
  salutation: "Dear",
  openingParagraph: "",
  bodyParagraph1: "",
  bodyParagraph2: "",
  closingParagraph: "",
  signOff: "Sincerely",
  accentColor: "#4F46E5",
  fontFamily: "Inter",
  template: "modern",
};

interface CoverLetterStore {
  letter: CoverLetterData;
  update: (partial: Partial<CoverLetterData>) => void;
  reset: () => void;
}

export const useCoverLetterStore = create<CoverLetterStore>()(
  persist(
    (set) => ({
      letter: defaultData,
      update: (partial) =>
        set((s) => ({ letter: { ...s.letter, ...partial } })),
      reset: () => set({ letter: defaultData }),
    }),
    { name: "resumeforge-cover-letter" }
  )
);
