"use client";
import { useState, useCallback, useRef, useEffect } from "react";
import { useResumeStore } from "@/store/resumeStore";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus, Trash2, PlusCircle, XCircle, RotateCcw,
  GripVertical, Wand2, CheckCircle2, AlertCircle, Loader2, Copy,
  ChevronUp, ChevronDown,
} from "lucide-react";
import { enhanceBullet }  from "@/lib/bulletEnhancer";
import { checkGrammar }   from "@/lib/grammarCheck";
import type { ExperienceEntry } from "@/types/resume";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// ── Date normalizer ──────────────────────────────────────────────────────────
const SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const FULL  = ["january","february","march","april","may","june","july","august",
               "september","october","november","december"];

function normalizeDate(raw: string): { value: string; changed: boolean } {
  const s = raw.trim();
  if (!s) return { value: s, changed: false };
  // LOGIC-05: Handle "present" variants as the first check after empty string
  if (/^(present|current|now|ongoing|till\s*date|to\s*date)$/i.test(s)) {
    return { value: "Present", changed: s !== "Present" };
  }
  if (/^[A-Z][a-z]{2} \d{4}$/.test(s)) return { value: s, changed: false };

  const slash = s.match(/^(\d{1,2})\/(\d{4})$/);
  if (slash) { const m = +slash[1]-1; if (m>=0&&m<12) return { value:`${SHORT[m]} ${slash[2]}`, changed:true }; }

  const dash = s.match(/^(\d{4})-(\d{2})$/);
  if (dash) { const m = +dash[2]-1; if (m>=0&&m<12) return { value:`${SHORT[m]} ${dash[1]}`, changed:true }; }

  const lower = s.toLowerCase();
  for (let i=0; i<FULL.length; i++) {
    if (lower.startsWith(FULL[i])) {
      const yr = s.match(/\d{4}/);
      if (yr) return { value:`${SHORT[i]} ${yr[0]}`, changed:true };
    }
  }
  return { value: s, changed: false };
}

// IMP-04: Exported so EducationStep can import and reuse the smart date normalizer
export function DateInput({ value, onChange, placeholder }: { value:string; onChange:(v:string)=>void; placeholder:string }) {
  const [notice, setNotice] = useState("");
  const handleBlur = () => {
    const { value: n, changed } = normalizeDate(value);
    if (changed) { onChange(n); setNotice(`→ "${n}"`); setTimeout(()=>setNotice(""),3000); }
  };
  return (
    <div>
      <input className="input-base" placeholder={placeholder} value={value}
        onChange={(e)=>onChange(e.target.value)} onBlur={handleBlur} />
      {notice && <p className="mt-1 text-xs text-emerald-600 animate-fade-in">✓ Formatted {notice}</p>}
    </div>
  );
}

// ── Smart bullet ─────────────────────────────────────────────────────────────
type BulletUI = "idle"|"enhancing"|"checking"|"grammar-ok"|"grammar-issues"|"enhanced"|"alternatives";

interface BulletAlternative {
  enhanced: string;
  angle: "impact" | "leadership" | "technical";
  source: "ai" | "local";
}

const ANGLE_LABELS: Record<string, string> = {
  impact:     "Impact",
  leadership: "Leadership",
  technical:  "Technical",
};

const ANGLE_COLORS: Record<string, string> = {
  impact:     "bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200",
  leadership: "bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-700 hover:bg-purple-100 dark:hover:bg-purple-900/50 text-purple-800 dark:text-purple-200",
  technical:  "bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-800 dark:text-blue-200",
};

function SmartBullet({
  bullet, jobTitle, onChange, onRemove, onMoveUp, onMoveDown, canRemove, canUp, canDown,
}: {
  bullet: string; jobTitle: string;
  onChange: (v:string) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  canRemove: boolean;
  canUp: boolean;
  canDown: boolean;
}) {
  const [ui, setUi]                         = useState<BulletUI>("idle");
  const [issues, setIssues]                 = useState<string[]>([]);
  const [corrected, setCorrected]           = useState("");
  const [prev, setPrev]                     = useState("");
  const [tip, setTip]                       = useState("");
  const [aiSource, setAiSource]             = useState<"ai" | "local">("local");
  const [alternatives, setAlternatives]     = useState<BulletAlternative[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    return () => { clearTimeout(timerRef.current); };
  }, []);

  // BUG-07: Wrap in useCallback to ensure stable identity. Always stores the
  // timer id in timerRef.current so the cleanup useEffect reliably clears it.
  const clearAfter = useCallback((ms=5000) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(()=>{ setUi("idle"); setIssues([]); setTip(""); setAlternatives([]); },ms);
  }, []);

  const enhance = useCallback(async ()=>{
    if (!bullet.trim()) return;
    setUi("enhancing");
    setAlternatives([]);

    // ── 1. Try AI single-enhance ─────────────────────────────────────────────
    try {
      const res = await fetch(`${API_URL}/api/enhance-bullet`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ bullet, job_title: jobTitle }),
        signal:  AbortSignal.timeout(15000),  // 15s for cold backend starts
      });
      if (res.ok) {
        const data: { enhanced: string; source: "ai" | "local" } = await res.json();
        setAiSource(data.source);
        const improved = data.enhanced?.trim();
        if (improved && improved.toLowerCase() !== bullet.toLowerCase()) {
          setPrev(bullet);
          onChange(improved);
          setTip(data.source === "ai" ? "✦ AI enhanced" : "");
          setUi("enhanced");
          clearAfter(6000);

          // ── 2. After primary enhance succeeds, silently fetch 3 alternatives
          try {
            const altRes = await fetch(`${API_URL}/api/enhance-bullet/alternatives`, {
              method:  "POST",
              headers: { "Content-Type": "application/json" },
              body:    JSON.stringify({ bullet, job_title: jobTitle }),
              signal:  AbortSignal.timeout(15000),
            });
            if (altRes.ok) {
              const altData: { alternatives: BulletAlternative[] } = await altRes.json();
              if (altData.alternatives?.length) {
                setAlternatives(altData.alternatives);
                setUi("alternatives");
                // BUG-07: Clear via timerRef directly (not clearAfter) to cancel
                // the previous auto-clear without scheduling a new one — keep
                // alternatives panel open until user makes a pick.
                if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = undefined; }
              }
            }
          } catch { /* alternatives are optional – swallow error */ }

          return;
        }
        // AI returned same text — fall through to strong local
      }
    } catch { /* network / timeout — fall through */ }

    // ── 3. Local fallback — always produces a meaningful improvement ─────────
    const result = enhanceBullet(bullet);
    setAiSource("local");
    // Local enhancer should always produce a change; force-apply even if text
    // is identical to surface a metric tip
    setPrev(bullet);
    onChange(result.enhanced);
    setTip(result.tipToAdd ?? "");
    setUi("enhanced");
    clearAfter(7000);
  },[bullet, jobTitle, onChange]);

  const pickAlternative = (alt: BulletAlternative) => {
    onChange(alt.enhanced);
    setAiSource(alt.source);
    setTip(alt.source === "ai" ? "✦ AI enhanced" : "");
    setAlternatives([]);
    setUi("enhanced");
    clearAfter(5000);
  };

  const checkGram = useCallback(async ()=>{
    if (!bullet.trim()||bullet.length<5) return;
    setUi("checking");
    try {
      const res = await checkGrammar(bullet);
      if (res.hasIssues) {
        setIssues(res.issues.map(i=>i.shortMessage||i.message).filter(Boolean));
        setCorrected(res.corrected);
        setUi("grammar-issues");
      } else {
        setUi("grammar-ok");
        clearAfter(4000);
      }
    } catch {
      setUi("idle");
    }
  },[bullet]);

  const applyFix = ()=>{ setPrev(bullet); onChange(corrected); setUi("enhanced"); setIssues([]); clearAfter(5000); };
  const revert   = ()=>{ if(prev){ onChange(prev); setPrev(""); } setUi("idle"); setAlternatives([]); };
  const isLoading = ui==="enhancing"||ui==="checking";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        {/* Up/down arrows */}
        <div className="flex flex-col shrink-0">
          <button onClick={onMoveUp} disabled={!canUp} title="Move up"
            className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 disabled:opacity-20 disabled:cursor-not-allowed transition-colors">
            <ChevronUp className="w-3 h-3" />
          </button>
          <button onClick={onMoveDown} disabled={!canDown} title="Move down"
            className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 disabled:opacity-20 disabled:cursor-not-allowed transition-colors">
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>
        <span className="text-slate-300 dark:text-slate-600 text-base shrink-0">•</span>
        <input
          className={`input-base flex-1 text-sm ${ui==="grammar-issues"?"border-amber-400 focus:ring-amber-400/30":""}`}
          placeholder="Reduced query time by 35% by optimising database indexes"
          value={bullet}
          onChange={(e)=>{ onChange(e.target.value); if(ui!=="idle"){ setUi("idle"); setIssues([]); setAlternatives([]); }}}
        />
        <div className="flex items-center gap-0.5 shrink-0">
          <button onClick={enhance} disabled={isLoading||!bullet.trim()} title="Improve bullet"
            className={`p-1.5 rounded-lg transition-all ${
              ui==="enhanced"||ui==="alternatives"
                ?"bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400":
              "text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
            } disabled:opacity-40 disabled:cursor-not-allowed`}>
            {ui==="enhancing"                    ?<Loader2 className="w-3.5 h-3.5 animate-spin"/>:
             ui==="enhanced"||ui==="alternatives"?<CheckCircle2 className="w-3.5 h-3.5"/>:
                                                  <Wand2 className="w-3.5 h-3.5"/>}
          </button>
          <button onClick={checkGram} disabled={isLoading||bullet.length<5} title="Check grammar"
            className={`p-1.5 rounded-lg transition-all text-[10px] font-bold ${
              ui==="grammar-issues"?"bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400":
              ui==="grammar-ok"    ?"bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400":
                                    "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            } disabled:opacity-40 disabled:cursor-not-allowed`}>
            {ui==="checking"       ?<Loader2 className="w-3.5 h-3.5 animate-spin"/>:
             ui==="grammar-issues" ?<AlertCircle className="w-3.5 h-3.5"/>:
             ui==="grammar-ok"     ?<CheckCircle2 className="w-3.5 h-3.5"/>:
                                    "ABC"}
          </button>
          {canRemove && (
            <button onClick={onRemove} className="text-slate-300 dark:text-slate-600 hover:text-red-400 dark:hover:text-red-400 transition-colors p-1">
              <XCircle className="w-4 h-4"/>
            </button>
          )}
        </div>
      </div>

      {/* Grammar issues panel */}
      {ui==="grammar-issues"&&issues.length>0 && (
        <div className="ml-9 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-700 animate-fade-in">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1">Grammar issues found:</p>
          <ul className="text-xs text-amber-600 dark:text-amber-400 list-disc list-inside space-y-0.5 mb-2">
            {issues.slice(0,3).map((iss,i)=><li key={i}>{iss}</li>)}
          </ul>
          <div className="flex gap-2">
            <button onClick={applyFix}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700
                         px-2.5 py-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors">
              Apply fix
            </button>
            <button onClick={()=>{setUi("idle");setIssues([]);}}
              className="text-xs text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 px-2 py-1">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Three-alternative picker — shown when AI returns alternatives */}
      {ui==="alternatives" && alternatives.length > 0 && (
        <div className="ml-9 animate-fade-in space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              Pick a style
            </p>
            <div className="flex items-center gap-2">
              {prev && (
                <button onClick={revert}
                  className="text-xs text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 underline">
                  Undo
                </button>
              )}
              <button onClick={()=>{ setUi("enhanced"); clearAfter(5000); }}
                className="text-xs text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300">
                Keep current
              </button>
            </div>
          </div>
          {alternatives.map((alt) => (
            <button
              key={alt.angle}
              onClick={()=>pickAlternative(alt)}
              className={`w-full text-left px-3 py-2 rounded-lg border text-xs leading-relaxed transition-all ${ANGLE_COLORS[alt.angle]}`}
            >
              <span className="font-semibold text-[10px] uppercase tracking-wider opacity-70 block mb-0.5">
                {ANGLE_LABELS[alt.angle]}
                {alt.source === "ai" && (
                  <span className="ml-1.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 px-1 py-0.5 rounded-full normal-case">AI</span>
                )}
              </span>
              {alt.enhanced}
            </button>
          ))}
        </div>
      )}

      {/* Simple enhanced confirmation */}
      {ui==="enhanced" && (
        <div className="ml-9 flex flex-wrap items-center gap-2 animate-fade-in">
          {aiSource === "ai" && (
            <span className="text-[10px] font-semibold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 px-1.5 py-0.5 rounded-full">AI</span>
          )}
          {tip && tip !== "✦ AI enhanced" && <p className="text-xs text-indigo-600 dark:text-indigo-400">{tip}</p>}
          {(!tip || tip === "✦ AI enhanced") && prev && <p className="text-xs text-emerald-600 dark:text-emerald-400">✓ Bullet improved</p>}
          {prev && (
            <button onClick={revert} className="text-xs text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 underline">Undo</button>
          )}
        </div>
      )}
      {ui==="grammar-ok" && (
        <p className="ml-9 text-xs text-emerald-600 animate-fade-in">✓ No grammar issues</p>
      )}
    </div>
  );
}

// ── Sortable job card ─────────────────────────────────────────────────────────
function SortableJobCard({
  job, jobIdx,
  isExpanded, onToggle,
  updateExperience, removeExperience, duplicateExperience,
  addExperienceBullet, updateExperienceBullet, removeExperienceBullet, moveExperienceBullet,
}: {
  job: ExperienceEntry; jobIdx: number;
  isExpanded: boolean;
  onToggle: () => void;
  updateExperience: (id: string, data: Partial<ExperienceEntry>) => void;
  removeExperience: (id: string) => void;
  duplicateExperience: (id: string) => void;
  addExperienceBullet: (id: string) => void;
  updateExperienceBullet: (id: string, idx: number, value: string) => void;
  removeExperienceBullet: (id: string, idx: number) => void;
  moveExperienceBullet: (id: string, from: number, to: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: job.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging?0.5:1 };

  return (
    <div ref={setNodeRef} style={style} className="card p-4 space-y-0">
      {/* ── Always-visible header ── */}
      <div className="flex items-center justify-between cursor-pointer" onClick={onToggle}>
        <div className="flex items-center gap-2">
          <button
            {...attributes} {...listeners}
            onClick={(e) => e.stopPropagation()}
            className="text-slate-300 dark:text-slate-600 hover:text-slate-500 dark:hover:text-slate-400 cursor-grab active:cursor-grabbing p-0.5 touch-none"
            title="Drag to reorder"
          >
            <GripVertical className="w-4 h-4"/>
          </button>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {job.title || "New Position"}{job.company ? ` @ ${job.company}` : ""}
            </p>
            {(job.startDate || job.endDate || job.current) && (
              <p className="text-xs text-slate-400">
                {job.startDate}
                {job.startDate && (job.endDate || job.current) ? " – " : ""}
                {job.current ? "Present" : job.endDate}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={(e) => { e.stopPropagation(); duplicateExperience(job.id); }}
            className="btn-ghost text-xs py-1 px-2 gap-1"
            title="Duplicate this role"
          >
            <Copy className="w-3 h-3"/> Duplicate
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); removeExperience(job.id); }}
            className="btn-danger"
          >
            <Trash2 className="w-3.5 h-3.5"/> Remove
          </button>
          {isExpanded
            ? <ChevronUp className="w-4 h-4 text-slate-400" />
            : <ChevronDown className="w-4 h-4 text-slate-400" />
          }
        </div>
      </div>

      {/* ── Collapsible body ── */}
      {isExpanded && (
        <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-4 mt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-base">Job Title</label>
              <input className="input-base" placeholder="Software Engineer" value={job.title}
                onChange={(e)=>updateExperience(job.id,{title:e.target.value})}/>
            </div>
            <div>
              <label className="label-base">Company</label>
              <input className="input-base" placeholder="Cognizant" value={job.company}
                onChange={(e)=>updateExperience(job.id,{company:e.target.value})}/>
            </div>
            <div>
              <label className="label-base">
                Location <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span>
              </label>
              <input className="input-base" placeholder="Hyderabad, India" value={job.location}
                onChange={(e)=>updateExperience(job.id,{location:e.target.value})}/>
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="label-base">Start Date</label>
                <DateInput value={job.startDate} placeholder="Jul 2025"
                  onChange={(v)=>updateExperience(job.id,{startDate:v})}/>
              </div>
              {!job.current && (
                <div className="flex-1">
                  <label className="label-base">End Date</label>
                  <DateInput value={job.endDate} placeholder="Dec 2025"
                    onChange={(v)=>updateExperience(job.id,{endDate:v})}/>
                </div>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer w-fit">
            <input type="checkbox" checked={job.current}
              onChange={(e)=>updateExperience(job.id,{current:e.target.checked})}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-500 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 dark:bg-slate-700"/>
            <span className="text-sm text-slate-600 dark:text-slate-300 font-medium">I currently work here</span>
          </label>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="label-base mb-0">Achievements & Responsibilities</label>
              <div className="flex items-center gap-3 text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                <span className="flex items-center gap-1"><Wand2 className="w-3 h-3 text-indigo-400"/> Improve</span>
                <span>ABC Grammar</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 mb-3">
              Use action verbs + numbers. ✦ improves bullets · ABC checks grammar · ↑↓ reorders.
            </p>
            <div className="space-y-2.5">
              {job.bullets.map((bullet:string, bIdx:number)=>(
                <SmartBullet
                  key={bIdx}
                  bullet={bullet}
                  jobTitle={job.title}
                  onChange={(v)=>updateExperienceBullet(job.id,bIdx,v)}
                  onRemove={()=>removeExperienceBullet(job.id,bIdx)}
                  onMoveUp={()=>moveExperienceBullet(job.id,bIdx,bIdx-1)}
                  onMoveDown={()=>moveExperienceBullet(job.id,bIdx,bIdx+1)}
                  canRemove={job.bullets.length>1}
                  canUp={bIdx>0}
                  canDown={bIdx<job.bullets.length-1}
                />
              ))}
            </div>
            <button onClick={()=>addExperienceBullet(job.id)} className="btn-ghost mt-2 text-xs">
              <PlusCircle className="w-3.5 h-3.5"/> Add bullet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ExperienceStep() {
  const {
    resume,
    addExperience, updateExperience, removeExperience, duplicateExperience, clearExperience,
    addExperienceBullet, updateExperienceBullet, removeExperienceBullet, moveExperienceBullet,
  } = useResumeStore();
  const { experience } = resume;
  const [confirmClear, setConfirmClear] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(
    experience.length > 0 ? experience[0].id : null
  );

  const sensors = useSensors(
    useSensor(PointerSensor,{activationConstraint:{distance:8}}),
    useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates})
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over||active.id===over.id) return;
    const oldIdx = experience.findIndex(e=>e.id===active.id);
    const newIdx = experience.findIndex(e=>e.id===over.id);
    useResumeStore.setState(s=>({
      resume:{...s.resume, experience:arrayMove([...s.resume.experience],oldIdx,newIdx)},
    }));
  };

  const handleAddExperience = () => {
    addExperience();
    // After adding, the new entry is the last one. We read from store state directly.
    const nextExp = useResumeStore.getState().resume.experience;
    if (nextExp.length > 0) {
      setExpandedId(nextExp[nextExp.length - 1].id);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h2 className="section-title">Work Experience</h2>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
            Drag <GripVertical className="inline w-3 h-3"/> to reorder · Most recent first
          </p>
        </div>
        {experience.length>0&&(
          confirmClear?(
            <div className="flex items-center gap-2 text-xs">
              <span className="text-red-500 dark:text-red-400">Clear all?</span>
              <button onClick={()=>{clearExperience();setConfirmClear(false);setExpandedId(null);}}
                className="font-semibold text-red-600 dark:text-red-400 hover:underline">Yes</button>
              <button onClick={()=>setConfirmClear(false)} className="text-slate-400 dark:text-slate-500 hover:underline">Cancel</button>
            </div>
          ):(
            <button onClick={()=>setConfirmClear(true)} className="btn-ghost text-xs py-1 px-2">
              <RotateCcw className="w-3 h-3"/> Clear section
            </button>
          )
        )}
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
        Use ✦ to AI-enhance bullets (Gemini-powered, falls back to local) · ABC checks grammar.
      </p>

      <div className="space-y-5">
        {experience.length === 0 && (
          <>
            {/* Ghost empty state */}
            <div className="opacity-50 pointer-events-none select-none card p-4 space-y-1 mb-4">
              <div className="text-xs font-semibold text-indigo-500 uppercase tracking-wider">Example</div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Software Engineer @ Google</p>
              <p className="text-xs text-slate-400">Jan 2022 – Dec 2023</p>
              <ul className="mt-2 space-y-0.5 pl-3">
                <li className="text-xs text-slate-500">• Built REST APIs handling 10M requests/day</li>
                <li className="text-xs text-slate-500">• Reduced server costs by 40% via caching</li>
              </ul>
              <p className="text-[10px] text-slate-400 mt-2 italic">Add your first experience below ↓</p>
            </div>
          </>
        )}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={experience.map(e=>e.id)} strategy={verticalListSortingStrategy}>
            {experience.map((job,idx)=>(
              <SortableJobCard
                key={job.id} job={job} jobIdx={idx}
                isExpanded={expandedId === job.id}
                onToggle={() => setExpandedId(expandedId === job.id ? null : job.id)}
                updateExperience={updateExperience}
                removeExperience={removeExperience}
                duplicateExperience={duplicateExperience}
                addExperienceBullet={addExperienceBullet}
                updateExperienceBullet={updateExperienceBullet}
                removeExperienceBullet={removeExperienceBullet}
                moveExperienceBullet={moveExperienceBullet}
              />
            ))}
          </SortableContext>
        </DndContext>
        <button onClick={handleAddExperience} className="btn-secondary w-full py-3">
          <Plus className="w-4 h-4"/> Add Experience
        </button>
      </div>
    </div>
  );
}
