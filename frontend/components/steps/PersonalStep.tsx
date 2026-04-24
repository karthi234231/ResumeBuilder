"use client";
import { useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { AlertCircle } from "lucide-react";
import PhotoUpload from "@/components/PhotoUpload";

interface FieldError { name?: string; email?: string; }

function validateEmail(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}

export default function PersonalStep() {
  const { resume, setPersonal, setPhoto } = useResumeStore();
  const p = resume.personal;
  const [errors, setErrors] = useState<FieldError>({});

  const validate = (key: string, value: string) => {
    if (key === "name" && !value.trim()) {
      setErrors((e) => ({ ...e, name: "Full name is required" }));
    } else if (key === "name") {
      setErrors((e) => ({ ...e, name: undefined }));
    }
    if (key === "email" && value && !validateEmail(value)) {
      setErrors((e) => ({ ...e, email: "Enter a valid email address" }));
    } else if (key === "email") {
      setErrors((e) => ({ ...e, email: undefined }));
    }
  };

  const normalizeUrl = (val: string, prefix: string) => {
    let v = val.trim();
    v = v.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
    // LOGIC-02: Only auto-prefix if it's a bare username (no dots, no slashes, no http).
    // This prevents prepending linkedin.com/in/ to a full URL like lnkd.in/shortlink
    // or turning github.io/page into github.com/github.io/page.
    if (v && !v.includes(".") && !v.includes("/") && !v.startsWith("http")) {
      v = prefix + v;
    }
    return v;
  };

  const field = (
    label: string,
    key: keyof typeof p,
    placeholder: string,
    opts?: { hint?: string; required?: boolean; type?: string; urlPrefix?: string }
  ) => {
    const err = (key === "name" || key === "email") ? errors[key] : undefined;
    // A11Y-05: Generate explicit id so label htmlFor creates a programmatic link
    const inputId = `personal-${String(key)}`;
    return (
      <div>
        <label htmlFor={inputId} className="label-base">
          {label}
          {opts?.required && <span className="text-red-400 ml-0.5">*</span>}
        </label>
        <input
          id={inputId}
          type={opts?.type || "text"}
          className={`input-base ${err ? "input-error" : ""}`}
          placeholder={placeholder}
          value={p[key] ?? ""}
          onChange={(e) => {
            let val = e.target.value;
            setPersonal({ [key]: val });
          }}
          onBlur={(e) => {
            let val = e.target.value;
            if (opts?.urlPrefix) val = normalizeUrl(val, opts.urlPrefix);
            setPersonal({ [key]: val });
            validate(key, val);
          }}
        />
        {err && (
          <p className="field-error">
            <AlertCircle className="w-3 h-3" />{err}
          </p>
        )}
        {opts?.hint && !err && <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{opts.hint}</p>}
      </div>
    );
  };

  return (
    <div className="animate-fade-in">
      <h2 className="section-title mb-1">Personal Information</h2>
      <p className="text-sm text-slate-500 mb-4">This appears at the top of your resume. Name and email are required.</p>

      {/* Photo upload */}
      <div className="mb-5">
        <PhotoUpload
          photoBase64={resume.personal.photo ?? ""}
          onChange={setPhoto}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field("Full Name",  "name",      "Karthik Jogi",               { required: true })}
        {field("Email",      "email",     "karthik@email.com",           { required: true, type: "email" })}
        {field("Phone",      "phone",     "+91 99999 99999")}
        {field("Location",   "location",  "Hyderabad, Telangana, India")}
        {field("LinkedIn",   "linkedin",  "linkedin.com/in/yourname",    {
          hint: "We'll auto-clean the URL — paste anything",
          urlPrefix: "linkedin.com/in/",
        })}
        {field("GitHub",     "github",    "github.com/yourusername",     {
          hint: "Paste full URL or just your username",
          urlPrefix: "github.com/",
        })}
        {field("Portfolio",  "portfolio", "yoursite.dev",                { hint: "Optional" })}
      </div>

      <div className="mt-5 info-box">
        <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 mb-1">💡 Tips</p>
        <ul className="text-xs text-indigo-600 dark:text-indigo-400 space-y-0.5 list-disc list-inside">
          <li>Use a professional email — avoid nicknames</li>
          <li>LinkedIn and GitHub links open directly from PDF</li>
        </ul>
      </div>
    </div>
  );
}
