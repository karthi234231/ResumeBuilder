"use client";
import { useRef, useCallback, useState } from "react";
import { Camera, X, Move } from "lucide-react";

// A4 canvas dimensions at 96 dpi
const A4_W = 794;
const A4_H = 1123;
const MM_PX = 96 / 25.4; // pixels per mm

/** Default: top-right corner, within standard 14mm page margins */
function defaultPos(size: number): { x: number; y: number } {
  const margin = Math.round(14 * MM_PX); // ≈ 53 px
  return {
    x: A4_W - margin - size,
    y: Math.round(margin * 0.35), // slightly inside top margin
  };
}

/** Centre-crop + resize a File to a square JPEG base64 string. */
function cropAndResize(file: File, targetPx = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = targetPx;
        canvas.height = targetPx;
        const ctx = canvas.getContext("2d")!;
        const dim = Math.min(img.width, img.height);
        ctx.drawImage(
          img,
          (img.width - dim) / 2,
          (img.height - dim) / 2,
          dim, dim,
          0, 0, targetPx, targetPx
        );
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

interface Props {
  /** base64 JPEG — empty string means no photo */
  photo: string;
  /** null = use auto default position */
  position: { x: number; y: number } | null;
  size: number;
  editable: boolean;
  /** Current LivePreview scale factor — used to convert viewport px ↔ A4 px */
  scale: number;
  onPositionChange: (pos: { x: number; y: number }) => void;
  onSizeChange: (size: number) => void;
  onUpload: (base64: string) => void;
  onRemove: () => void;
}

export function PhotoOverlay({
  photo, position, size, editable, scale,
  onPositionChange, onSizeChange, onUpload, onRemove,
}: Props) {
  const fileRef   = useRef<HTMLInputElement>(null);
  const [hovered, setHovered]     = useState(false);
  const [dragging, setDragging]   = useState(false);
  const [resizing, setResizing]   = useState(false);

  const pos = position ?? defaultPos(size);

  // ── Drag to reposition ────────────────────────────────────────────────────
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);

  const onDragDown = useCallback(
    (e: React.MouseEvent) => {
      if (!editable) return;
      e.preventDefault();
      e.stopPropagation();
      setDragging(true);
      dragRef.current = { sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y };

      const onMove = (ev: MouseEvent) => {
        const d = dragRef.current;
        if (!d) return;
        const nx = Math.max(0, Math.min(A4_W - size, d.px + (ev.clientX - d.sx) / scale));
        const ny = Math.max(0, Math.min(A4_H - size, d.py + (ev.clientY - d.sy) / scale));
        onPositionChange({ x: nx, y: ny });
      };
      const onUp = () => {
        setDragging(false);
        dragRef.current = null;
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [editable, pos.x, pos.y, scale, size, onPositionChange],
  );

  // ── Drag to resize ────────────────────────────────────────────────────────
  const resizeRef = useRef<{ sx: number; sy: number; s0: number } | null>(null);

  const onResizeDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setResizing(true);
      resizeRef.current = { sx: e.clientX, sy: e.clientY, s0: size };

      const onMove = (ev: MouseEvent) => {
        const r = resizeRef.current;
        if (!r) return;
        const delta = ((ev.clientX - r.sx) + (ev.clientY - r.sy)) / (2 * scale);
        onSizeChange(Math.round(Math.max(32, Math.min(160, r.s0 + delta))));
      };
      const onUp = () => {
        setResizing(false);
        resizeRef.current = null;
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [scale, size, onSizeChange],
  );

  // ── File upload ───────────────────────────────────────────────────────────
  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) return;
      if (file.size > 5 * 1024 * 1024) return;
      try { onUpload(await cropAndResize(file)); } catch { /* ignore */ }
    },
    [onUpload],
  );

  // Nothing to show in static mode with no photo
  if (!photo && !editable) return null;

  const showHover = editable && hovered && !dragging;

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: pos.x,
          top: pos.y,
          width: size,
          height: size,
          zIndex: 20,
          userSelect: "none",
          cursor: editable ? (dragging ? "grabbing" : "grab") : "default",
        }}
        onMouseEnter={() => editable && setHovered(true)}
        onMouseLeave={() => editable && setHovered(false)}
        onMouseDown={onDragDown}
      >
        {/* ── Circle photo / placeholder ─────────────────────────────────── */}
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: "50%",
            overflow: "hidden",
            border: "2.5px solid rgba(255,255,255,0.95)",
            boxShadow: "0 2px 14px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.07)",
            background: "#e2e8f0",
          }}
        >
          {photo ? (
            <img
              src={photo}
              alt="Profile"
              draggable={false}
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none" }}
            />
          ) : (
            // Edit-mode placeholder — click to open file picker
            <div
              style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", background: "#f1f5f9" }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => fileRef.current?.click()}
            >
              <Camera style={{ width: size * 0.32, height: size * 0.32, color: "#94a3b8" }} />
              {size >= 52 && (
                <span style={{ fontSize: Math.max(8, Math.round(size * 0.13)), color: "#94a3b8", marginTop: 4, textAlign: "center", lineHeight: 1.2 }}>
                  Add photo
                </span>
              )}
            </div>
          )}
        </div>

        {/* ── Edit-mode selection ring ───────────────────────────────────── */}
        {editable && (hovered || dragging || resizing) && (
          <div
            style={{
              position: "absolute", inset: -3,
              borderRadius: "50%",
              border: "2px dashed #6366f1",
              pointerEvents: "none",
            }}
          />
        )}

        {/* ── Move icon overlay (on hover, photo only) ──────────────────── */}
        {showHover && photo && !resizing && (
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: "50%",
              background: "rgba(0,0,0,0.28)",
              display: "flex", alignItems: "center", justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <Move style={{ width: size * 0.28, height: size * 0.28, color: "white" }} />
          </div>
        )}

        {/* ── Remove button (×, top-right) ──────────────────────────────── */}
        {showHover && photo && (
          <button
            style={{
              position: "absolute", top: -5, right: -5,
              width: 18, height: 18, borderRadius: "50%",
              background: "#ef4444", border: "2px solid white",
              color: "white", padding: 0, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            title="Remove photo"
          >
            <X style={{ width: 9, height: 9 }} />
          </button>
        )}

        {/* ── Replace button (camera, bottom-left) ──────────────────────── */}
        {showHover && photo && (
          <button
            style={{
              position: "absolute", bottom: -5, left: -5,
              width: 18, height: 18, borderRadius: "50%",
              background: "#6366f1", border: "2px solid white",
              color: "white", padding: 0, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); fileRef.current?.click(); }}
            title="Replace photo"
          >
            <Camera style={{ width: 9, height: 9 }} />
          </button>
        )}

        {/* ── Resize handle (bottom-right corner) ───────────────────────── */}
        {editable && (hovered || resizing) && (
          <div
            style={{
              position: "absolute", bottom: -2, right: -2,
              width: 12, height: 12,
              background: "#6366f1", border: "2px solid white", borderRadius: 2,
              cursor: "nwse-resize",
            }}
            onMouseDown={onResizeDown}
          />
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
    </>
  );
}
