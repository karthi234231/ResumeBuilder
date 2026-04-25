"use client";
import { useRef, useEffect, useCallback } from "react";

interface Props {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  multiline?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onEnter?: () => void;
  onDeleteEmpty?: () => void;
  tabIndex?: number;
  autoFocus?: boolean;
  ariaLabel?: string;
}

// HTML-encode special chars in a text node so innerHTML round-trips safely
function encodeText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Recursively walk the DOM and emit a clean HTML string.
 * Allowed tags: <strong> and <em>.
 * Everything else is unwrapped (text content extracted).
 * Block elements and <br> produce newlines (only meaningful for multiline).
 */
function sanitize(node: Node): string {
  let out = "";
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      out += encodeText(child.textContent ?? "");
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === "strong" || tag === "b") {
        const inner = sanitize(el);
        if (inner) out += `<strong>${inner}</strong>`;
      } else if (tag === "em" || tag === "i") {
        const inner = sanitize(el);
        if (inner) out += `<em>${inner}</em>`;
      } else if (tag === "br") {
        out += "\n";
      } else if (tag === "div" || tag === "p") {
        const inner = sanitize(el);
        if (inner) out += (out && !out.endsWith("\n") ? "\n" : "") + inner;
      } else {
        // Unknown tag — unwrap
        out += sanitize(el);
      }
    }
  }
  return out;
}

/**
 * Convert a plain-text-or-HTML value to safe innerHTML for the div.
 * Plain text values (no recognised HTML tags) are HTML-encoded and newlines
 * are converted to <br> so they render visually.
 */
function toDisplay(value: string): string {
  const hasHtml = /<(?:strong|em|b|i)\b/i.test(value);
  if (hasHtml) {
    // Already rich HTML from a previous save — use as-is
    return value.replace(/\n/g, "<br>");
  }
  // Plain text (legacy or freshly typed plain) — encode + convert newlines
  return encodeText(value).replace(/\n/g, "<br>");
}

export function RichEditableField({
  value,
  onChange,
  placeholder = "Click to edit…",
  multiline = false,
  className = "",
  style,
  onEnter,
  onDeleteEmpty,
  tabIndex = 0,
  autoFocus = false,
  ariaLabel,
}: Props) {
  const ref           = useRef<HTMLDivElement>(null);
  const isFocused     = useRef(false);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync store → DOM only when not focused (handles undo / external updates)
  useEffect(() => {
    if (!isFocused.current && ref.current) {
      const display = toDisplay(value ?? "");
      if (ref.current.innerHTML !== display) {
        ref.current.innerHTML = display;
      }
    }
  }, [value]);

  // Move cursor to end on autoFocus
  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
      const range = document.createRange();
      const sel = window.getSelection();
      range.selectNodeContents(ref.current);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flush = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    if (ref.current) onChange(sanitize(ref.current));
  }, [onChange]);

  const handleInput = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    if (ref.current) {
      const html = sanitize(ref.current);
      debounceTimer.current = setTimeout(() => onChange(html), 150);
    }
  }, [onChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      // Ctrl/Cmd+B and Ctrl/Cmd+I — let execCommand handle formatting
      if ((e.ctrlKey || e.metaKey) && e.key === "b") {
        e.preventDefault();
        document.execCommand("bold");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "i") {
        e.preventDefault();
        document.execCommand("italic");
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        ref.current?.blur();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (!multiline) {
          onEnter?.();
        } else {
          // Use insertLineBreak (<br>) instead of browser's default <div> insertion.
          // This makes Backspace predictable — deleting a <br> behaves like any character.
          document.execCommand("insertLineBreak");
          handleInput();
        }
        return;
      }
      if (e.key === "Backspace" && ref.current?.textContent === "") {
        e.preventDefault();
        onDeleteEmpty?.();
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        const all = document.querySelectorAll<HTMLElement>("[data-inline-editable]");
        const arr = Array.from(all);
        const idx = ref.current ? arr.indexOf(ref.current) : -1;
        const next = e.shiftKey ? arr[idx - 1] : arr[idx + 1];
        next?.focus();
      }
    },
    [onEnter, onDeleteEmpty, multiline],
  );

  // Paste as plain text to avoid importing external rich formatting
  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain");
      document.execCommand("insertText", false, text);
      handleInput();
    },
    [handleInput],
  );

  return (
    <div
      ref={ref}
      contentEditable="true"
      suppressContentEditableWarning
      data-inline-editable
      data-rich-editable
      tabIndex={tabIndex}
      role="textbox"
      aria-multiline={multiline}
      aria-label={ariaLabel ?? placeholder}
      data-placeholder={placeholder}
      className={[
        "outline-none cursor-text",
        "hover:ring-2 hover:ring-indigo-200 hover:ring-offset-1 rounded-sm",
        "focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 rounded-sm",
        "transition-shadow duration-100",
        className,
      ].join(" ")}
      style={style}
      onFocus={() => { isFocused.current = true; }}
      onBlur={() => { isFocused.current = false; flush(); }}
      onInput={handleInput}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
    />
  );
}
