"use client";
import { useEffect, useState, useCallback } from "react";

interface ToolbarPos {
  x: number;
  y: number;
  bold: boolean;
  italic: boolean;
}

/**
 * Floating format toolbar that appears above the current text selection
 * when the selection is inside a [data-rich-editable] element.
 * Mount once in LivePreview when editable=true.
 */
export function FormatToolbar() {
  const [pos, setPos] = useState<ToolbarPos | null>(null);

  const update = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setPos(null);
      return;
    }

    // Only show inside rich-editable fields
    const anchor = sel.anchorNode?.parentElement;
    if (!anchor?.closest("[data-rich-editable]")) {
      setPos(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (!rect.width) { setPos(null); return; }

    setPos({
      x: rect.left + rect.width / 2,
      y: rect.top,
      bold:   document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
    });
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, [update]);

  const apply = useCallback((cmd: string) => {
    document.execCommand(cmd);
    // Re-read state after command
    setTimeout(update, 0);
  }, [update]);

  if (!pos) return null;

  const btn = (label: string, cmd: string, active: boolean, extraStyle?: React.CSSProperties) => (
    <button
      style={{
        width: 28, height: 28,
        border: "none",
        borderRadius: 5,
        cursor: "pointer",
        fontSize: 13,
        fontWeight: 700,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: active ? "#4f46e5" : "transparent",
        color: active ? "#ffffff" : "#cbd5e1",
        transition: "background 100ms",
        ...extraStyle,
      }}
      onMouseEnter={(e) => {
        if (!active) (e.currentTarget as HTMLElement).style.background = "#334155";
      }}
      onMouseLeave={(e) => {
        if (!active) (e.currentTarget as HTMLElement).style.background = "transparent";
      }}
      onClick={() => apply(cmd)}
      title={cmd === "bold" ? "Bold (Ctrl+B)" : "Italic (Ctrl+I)"}
    >
      {label}
    </button>
  );

  return (
    <div
      style={{
        position: "fixed",
        left: pos.x,
        top: pos.y - 8,
        transform: "translate(-50%, -100%)",
        zIndex: 99999,
        pointerEvents: "auto",
      }}
      // Prevent mousedown from stealing focus / collapsing selection
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* Toolbar body */}
      <div
        style={{
          background: "#1e293b",
          borderRadius: 8,
          padding: "3px 5px",
          display: "flex",
          alignItems: "center",
          gap: 2,
          boxShadow: "0 4px 18px rgba(0,0,0,0.40), 0 1px 4px rgba(0,0,0,0.20)",
        }}
      >
        {btn("B", "bold",   pos.bold)}
        {btn("I", "italic", pos.italic, { fontStyle: "italic", fontWeight: 400 })}
      </div>

      {/* Downward caret */}
      <div
        style={{
          position: "absolute",
          bottom: -5,
          left: "50%",
          transform: "translateX(-50%)",
          width: 0, height: 0,
          borderLeft: "5px solid transparent",
          borderRight: "5px solid transparent",
          borderTop: "5px solid #1e293b",
        }}
      />
    </div>
  );
}
