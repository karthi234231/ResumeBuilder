"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import ResumePreview from "@/components/ResumePreview";
import { FormatToolbar } from "@/components/FormatToolbar";
import { PhotoOverlay } from "@/components/PhotoOverlay";
import { useResumeStore } from "@/store/resumeStore";
import { ResumeData, TemplateId } from "@/types/resume";
import { AlertTriangle, ZoomIn, ZoomOut, RotateCcw, Download, Loader2 } from "lucide-react";

// A4 at 96 dpi: 210mm × 297mm = 794px × 1123px
const A4_W = 794;
const A4_H = 1123;

const ZOOM_LEVELS = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];

interface Props {
  resume: ResumeData;
  template: TemplateId;
  className?: string;
  /** When true the canvas becomes a WYSIWYG editor (summary + bullets editable inline) */
  editable?: boolean;
  /** Optional download handlers — when provided a small download icon appears in the zoom bar */
  onDownloadPDF?: () => void;
  onDownloadDOCX?: () => void;
  isGenerating?: boolean;
}

export default function LivePreview({ resume, template, className = "", editable = false, onDownloadPDF, onDownloadDOCX, isGenerating }: Props) {
  const { photoPosition, photoSize, setPhotoPosition, setPhotoSize, setPhoto, sectionSpacing, setSectionSpacing } = useResumeStore();

  const wrapRef      = useRef<HTMLDivElement>(null);
  const contentRef   = useRef<HTMLDivElement>(null);
  const [autoScale, setAutoScale]       = useState(0.5);
  const [manualZoom, setManualZoom]     = useState<number | null>(null);
  const [overflow, setOverflow]         = useState(false);
  const [overflowPx, setOverflowPx]     = useState(0);
  const [pageCount, setPageCount]       = useState(1);

  // IMP-06: Debounce the resume for the actual preview render to avoid lag on every keystroke
  const [displayResume, setDisplayResume] = useState(resume);
  useEffect(() => {
    const t = setTimeout(() => setDisplayResume(resume), 150);
    return () => clearTimeout(t);
  }, [resume]);

  // IMP-07: Show subtle opacity reduction during the debounce window
  const [isUpdating, setIsUpdating] = useState(false);
  useEffect(() => {
    setIsUpdating(true);
    const t = setTimeout(() => setIsUpdating(false), 150);
    return () => clearTimeout(t);
  }, [resume]);

  const scale = manualZoom ?? autoScale;

  // Recalculate auto-scale whenever the container resizes
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth - 32; // subtract padding
      if (w > 0) setAutoScale(Math.min(w / A4_W, 1.0));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Detect content overflow beyond one A4 page.
  // contentRef has height: A4_H set, so scrollHeight always equals A4_H there.
  // Instead measure the inner ResumePreview child (first child) actual rendered height.
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const check = () => {
      const child = el.firstElementChild as HTMLElement | null;
      const h = child ? child.scrollHeight : el.scrollHeight;
      setOverflow(h > A4_H);
      setOverflowPx(Math.max(0, h - A4_H));
      setPageCount(Math.ceil(h / A4_H));
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []); // PERF-05: remove resume dep — ResizeObserver fires naturally when content changes

  const zoomIn = useCallback(() => {
    const current = manualZoom ?? autoScale;
    const next = ZOOM_LEVELS.find((z) => z > current);
    if (next) setManualZoom(next);
  }, [manualZoom, autoScale]);

  const zoomOut = useCallback(() => {
    const current = manualZoom ?? autoScale;
    const prev = [...ZOOM_LEVELS].reverse().find((z) => z < current);
    if (prev) setManualZoom(prev);
  }, [manualZoom, autoScale]);

  const resetZoom = useCallback(() => {
    setManualZoom(null);
  }, []);

  const scaledHeight = A4_H * scale;

  const [showDownloadMenu, setShowDownloadMenu] = useState(false);

  return (
    <div className={`flex flex-col ${className}`}>
      {/* Zoom controls + download */}
      <div className="flex items-center justify-between px-1 mb-2">
        <div className="flex items-center gap-1">
          <button
            onClick={zoomOut}
            disabled={scale <= ZOOM_LEVELS[0]}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5 text-slate-500" />
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400 w-10 text-center font-mono">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={zoomIn}
            disabled={scale >= ZOOM_LEVELS[ZOOM_LEVELS.length - 1]}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5 text-slate-500" />
          </button>
          {manualZoom !== null && (
            <button
              onClick={resetZoom}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              title="Reset zoom"
            >
              <RotateCcw className="w-3 h-3 text-slate-400" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 dark:text-slate-500">
            Page{pageCount > 1 ? `s: ${pageCount}` : ": 1"} · A4
          </span>
          {overflow && (
            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">⚠ Overflow</span>
          )}
          {/* Download icon — shown when handlers provided */}
          {(onDownloadPDF || onDownloadDOCX) && (
            <div className="relative">
              <button
                onClick={() => setShowDownloadMenu((s) => !s)}
                title="Download"
                className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
              >
                {isGenerating
                  ? <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
                  : <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
              </button>
              {showDownloadMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowDownloadMenu(false)} />
                  <div className="absolute right-0 top-full mt-1 z-50 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden min-w-[120px]">
                    {onDownloadPDF && (
                      <button
                        onClick={() => { setShowDownloadMenu(false); onDownloadPDF(); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-600" />
                        Download PDF
                      </button>
                    )}
                    {onDownloadDOCX && (
                      <button
                        onClick={() => { setShowDownloadMenu(false); onDownloadDOCX(); }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors border-t border-slate-100 dark:border-slate-700"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-600" />
                        Download DOC
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Scaled A4 preview */}
      <div
        ref={wrapRef}
        className="w-full overflow-x-hidden"
        style={{ paddingLeft: "16px", paddingRight: "16px" }}
      >
        {/* Paper shadow frame — IMP-07: opacity reduces during debounce window (skipped in editable mode) */}
        <div
          className={`transition-opacity duration-150 ${!editable && isUpdating ? "opacity-70" : "opacity-100"}`}
          style={{
            height: scaledHeight,
            overflow: "hidden",
            position: "relative",
            boxShadow: "0 4px 24px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.08)",
            borderRadius: "2px",
          }}
        >
          {/* Inner real-size A4, scaled down and horizontally centered */}
          <div
            ref={contentRef}
            style={{
              width: A4_W,
              height: A4_H,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
              position: "absolute",
              top: 0,
              /* Center the scaled paper: offset = 50% of frame - 50% of scaled width */
              left: `max(0px, calc(50% - ${(A4_W * scale) / 2}px))`,
              WebkitFontSmoothing: "antialiased",
              MozOsxFontSmoothing: "grayscale",
            } as React.CSSProperties}
          >
            {/* In editable mode use live resume (no debounce) so the isFocused guard in
                InlineEditableField keeps the active field responsive. In read-only mode
                use displayResume (debounced) to prevent re-renders on every keystroke. */}
            <ResumePreview resume={editable ? resume : displayResume} template={template} editable={editable} />

            {/* Photo overlay — absolutely positioned over the A4 canvas */}
            {(resume.personal.photo || editable) && (
              <PhotoOverlay
                photo={resume.personal.photo ?? ""}
                position={photoPosition}
                size={photoSize}
                editable={editable}
                scale={scale}
                onPositionChange={setPhotoPosition}
                onSizeChange={setPhotoSize}
                onUpload={(b64) => setPhoto(b64)}
                onRemove={() => { setPhoto(""); setPhotoPosition(null); }}
              />
            )}
          </div>

          {/* Page-break indicator lines */}
          {pageCount > 1 &&
            Array.from({ length: pageCount - 1 }, (_, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: A4_H * scale * (i + 1),
                  left: 0,
                  right: 0,
                  height: 2,
                  background: "rgba(239, 68, 68, 0.6)",
                  zIndex: 10,
                  pointerEvents: "none",
                }}
              />
            ))}
        </div>
      </div>

      {/* Overflow warning */}
      {overflow && (
        <div className="mx-4 mt-2 flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 animate-fade-in">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Content overflows onto page {pageCount}
            </p>
            <p className="text-xs text-amber-600 dark:text-amber-500 mt-0.5">
              Exceeds 1 page by ~{Math.round(overflowPx * 0.264)}mm.
              Shorten bullets, reduce scale in Section Styles, or use Compact density.
            </p>
          </div>
        </div>
      )}

      {displayResume.personal.name && (
        <p className="text-center text-[10px] text-slate-400 dark:text-slate-500 mt-3">
          Preview mirrors your PDF exactly · download for the final file
        </p>
      )}

      {/* Floating format toolbar — only active in editable mode */}
      {editable && <FormatToolbar />}
    </div>
  );
}
