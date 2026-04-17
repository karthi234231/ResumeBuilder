"use client";
import { useResumeStore } from "@/store/resumeStore";

export default function PersonalStep() {
  const { resume, setPersonal } = useResumeStore();
  const p = resume.personal;

  const field = (
    label: string,
    key: keyof typeof p,
    placeholder: string,
    hint?: string,
    required?: boolean
  ) => (
    <div>
      <label className="label-base">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <input
        type="text"
        className="input-base"
        placeholder={placeholder}
        value={p[key]}
        onChange={(e) => setPersonal({ [key]: e.target.value })}
      />
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );

  return (
    <div>
      <h2 className="section-title mb-1">Personal Information</h2>
      <p className="text-sm text-slate-500 mb-6">This appears at the top of your resume.</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field("Full Name",    "name",      "Karthik Jogi",                "", true)}
        {field("Email",        "email",     "karthik@email.com",            "", true)}
        {field("Phone",        "phone",     "+91 99999 99999")}
        {field("Location",     "location",  "Hyderabad, India")}
        {field("LinkedIn",     "linkedin",  "linkedin.com/in/karthikjogi",
          "Paste the full URL or just the path")}
        {field("GitHub",       "github",    "github.com/karthi234231",
          "Paste the full URL or just the path")}
        {field("Portfolio",    "portfolio", "karthik.dev", "Optional")}
      </div>
    </div>
  );
}
