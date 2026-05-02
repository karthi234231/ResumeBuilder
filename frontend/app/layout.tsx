import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ResumeForge — Professional Resume Builder",
  description: "Build an ATS-optimized LaTeX resume in minutes. Import your existing resume, pick a template, preview live, download PDF. Free, no account needed.",
  keywords: ["resume builder", "ATS resume", "LaTeX resume", "CV builder", "free resume"],
};

// Inline script runs before React hydration — prevents flash of wrong theme.
// Default is dark; user can switch and preference is persisted in localStorage.
const themeScript = `(function(){
  try {
    var t = localStorage.getItem('theme');
    if (t === 'light') { document.documentElement.classList.remove('dark'); }
    else { document.documentElement.classList.add('dark'); }
  } catch(e) {
    document.documentElement.classList.add('dark');
  }
})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">Skip to main content</a>
        {children}
      </body>
    </html>
  );
}
