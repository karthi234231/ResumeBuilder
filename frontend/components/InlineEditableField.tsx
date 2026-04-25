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

export function InlineEditableField({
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
    if (!isFocused.current && ref.current && ref.current.textContent !== value) {
      ref.current.textContent = value;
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
    // Only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flush = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    onChange(ref.current?.textContent ?? "");
  }, [onChange]);

  const handleInput = useCallback(() => {
    const text = ref.current?.textContent ?? "";
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => onChange(text), 150);
  }, [onChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Escape") {
        e.preventDefault();
        ref.current?.blur();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        onEnter?.();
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
    [onEnter, onDeleteEmpty],
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain");
      const sel = window.getSelection();
      if (!sel?.rangeCount) return;
      sel.deleteFromDocument();
      sel.getRangeAt(0).insertNode(document.createTextNode(text));
      sel.collapseToEnd();
      handleInput();
    },
    [handleInput],
  );

  return (
    <div
      ref={ref}
      // "plaintext-only" strips HTML from paste and prevents rich-text insertion.
      // Supported: Chrome/Edge 2019+, Safari 2022+, Firefox 2023+.
      contentEditable={"plaintext-only" as "inherit"}
      suppressContentEditableWarning
      data-inline-editable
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
      onFocus={() => {
        isFocused.current = true;
      }}
      onBlur={() => {
        isFocused.current = false;
        flush();
      }}
      onInput={handleInput}
      onKeyDown={handleKeyDown}
      onPaste={handlePaste}
    />
  );
}
