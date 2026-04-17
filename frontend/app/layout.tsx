import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResumeForge — Professional Resume Builder",
  description: "Build an ATS-optimized LaTeX resume in minutes. Import your existing resume, pick a template, preview live, download PDF. Free, no account needed.",
  keywords: ["resume builder", "ATS resume", "LaTeX resume", "CV builder", "free resume"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
