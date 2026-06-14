"use client";

import React, {
  useRef,
  useEffect,
  useCallback,
  useLayoutEffect,
  useImperativeHandle,
} from "react";

const MAX_HEIGHT_PX = 200;
const LINE_HEIGHT = "1.5";
const FONT_SIZE = "16px";

export interface CreatePostTextAreaProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  maxChars: number;
  charCount: number;
  readOnly?: boolean;
  onFocus?: () => void;
  className?: string;
}

/** Ref handle compatible with parent (focus, blur, value, selectionStart, selectionEnd) */
export interface CreatePostTextAreaHandle {
  focus: () => void;
  blur: () => void;
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

function getTextContent(container: HTMLElement | null): string {
  if (!container) return "";
  return container.innerText ?? "";
}

function getSelectionOffsets(container: HTMLElement | null): {
  start: number;
  end: number;
} {
  if (!container) return { start: 0, end: 0 };
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return { start: 0, end: 0 };
  const range = sel.getRangeAt(0);
  try {
    const pre = document.createRange();
    pre.selectNodeContents(container);
    pre.setEnd(range.startContainer, range.startOffset);
    const start = pre.toString().length;
    pre.setEnd(range.endContainer, range.endOffset);
    const end = pre.toString().length;
    return { start, end };
  } catch {
    return { start: 0, end: 0 };
  }
}

function setSelectionOffsets(
  container: HTMLElement | null,
  start: number,
  end: number
): void {
  if (!container) return;
  const sel = window.getSelection();
  if (!sel) return;
  let charIndex = 0;
  let startNode: Node | null = null;
  let startOffset = 0;
  let endNode: Node | null = null;
  let endOffset = 0;

  function walk(node: Node): boolean {
    if (node.nodeType === Node.TEXT_NODE) {
      const len = (node.textContent ?? "").length;
      if (!startNode && charIndex + len >= start) {
        startNode = node;
        startOffset = start - charIndex;
      }
      if (!endNode && charIndex + len >= end) {
        endNode = node;
        endOffset = end - charIndex;
        return true;
      }
      charIndex += len;
      return false;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      for (let i = 0; i < node.childNodes.length; i++) {
        if (walk(node.childNodes[i])) return true;
      }
    }
    return false;
  }

  walk(container);
  if (!startNode) {
    startNode = container;
    startOffset = 0;
  }
  if (!endNode) {
    endNode = container;
    endOffset = container.childNodes.length;
  }
  try {
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    sel.removeAllRanges();
    sel.addRange(range);
  } catch {
    // ignore
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Build HTML string with @ and # as colored text only (no background highlight) */
function valueToHtml(value: string, maxChars: number): string {
  const clamped = value.slice(0, maxChars);
  const parts = clamped.split(/([@#]\w+)/g);
  const html = parts
    .map((part) => {
      if (part.startsWith("@") || part.startsWith("#")) {
        return `<span class="text-[#3F51B5] bg-transparent">${escapeHtml(part)}</span>`;
      }
      return escapeHtml(part);
    })
    .join("");
  if (value.length > maxChars) {
    return (
      html +
      `<span class="text-red-500">${escapeHtml(value.slice(maxChars))}</span>`
    );
  }
  return html;
}

const CreatePostTextArea = React.forwardRef<
  CreatePostTextAreaHandle,
  CreatePostTextAreaProps
>(function CreatePostTextArea(
  {
    value,
    onChange,
    placeholder = "Share your thoughts...",
    maxChars,
    charCount,
    readOnly = false,
    onFocus: onFocusProp,
    className,
  },
  ref
) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(
    null
  );
  const savedScrollTopRef = useRef<number>(0);
  const skipSaveScrollRef = useRef<boolean>(false); // true after Enter so handleInput doesn’t overwrite
  const justInsertedLineBreakRef = useRef<boolean>(false); // true after Enter so we scroll to show new line
  const scrollToBottomNextResizeRef = useRef<boolean>(false); // ensures scroll happens after auto-resize runs

  const notifyChange = useCallback(
    (plainText: string) => {
      // Pass full text so parent can disable post when length > maxChars; excess is shown in red
      onChange({
        target: { value: plainText },
      } as React.ChangeEvent<HTMLTextAreaElement>);
    },
    [onChange]
  );

  const applyPendingSelection = useCallback(() => {
    const p = pendingSelectionRef.current;
    if (p && divRef.current) {
      setSelectionOffsets(divRef.current, p.start, p.end);
      pendingSelectionRef.current = null;
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => divRef.current?.focus(),
      blur: () => divRef.current?.blur(),
      get value() {
        return value;
      },
      set value(v: string) {
        notifyChange(v);
      },
      get selectionStart() {
        return getSelectionOffsets(divRef.current).start;
      },
      set selectionStart(n: number) {
        pendingSelectionRef.current = { start: n, end: n };
        requestAnimationFrame(applyPendingSelection);
      },
      get selectionEnd() {
        return getSelectionOffsets(divRef.current).end;
      },
      set selectionEnd(n: number) {
        const start = getSelectionOffsets(divRef.current).start;
        pendingSelectionRef.current = { start, end: n };
        requestAnimationFrame(applyPendingSelection);
      },
    }),
    [value, notifyChange, applyPendingSelection]
  );

  // Sync contentEditable content from value (so we control the source of truth; avoids React/input conflict)
  useLayoutEffect(() => {
    const el = divRef.current;
    if (!el) return;
    const html = valueToHtml(value, maxChars);
    if (el.innerHTML !== html) {
      el.innerHTML = html;
      applyPendingSelection();
      const shouldScrollToCaret = justInsertedLineBreakRef.current;
      justInsertedLineBreakRef.current = false;
      requestAnimationFrame(() => {
        const div = divRef.current;
        if (!div) return;
        if (shouldScrollToCaret) {
          // After Enter: scroll so the new line / caret is visible (scroll to bottom of content)
          div.scrollTop = Math.max(0, div.scrollHeight - div.clientHeight);
        } else {
          div.scrollTop = savedScrollTopRef.current;
        }
      });
    } else {
      applyPendingSelection();
    }
  }, [value, maxChars, applyPendingSelection]);

  // Auto-resize height
  useEffect(() => {
    const el = divRef.current;
    if (!el) return;
    const prevScrollTop = el.scrollTop;
    el.style.height = "auto";
    const height = Math.min(el.scrollHeight, MAX_HEIGHT_PX);
    el.style.height = `${height}px`;
    if (scrollToBottomNextResizeRef.current) {
      scrollToBottomNextResizeRef.current = false;
      el.scrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
    } else {
      // Preserve scroll position during normal typing
      el.scrollTop = prevScrollTop;
    }
  }, [value]);

  const handleInput = useCallback(() => {
    const el = divRef.current;
    if (!el) return;
    if (!skipSaveScrollRef.current) savedScrollTopRef.current = el.scrollTop;
    skipSaveScrollRef.current = false;
    const plain = getTextContent(el);
    pendingSelectionRef.current = getSelectionOffsets(el);
    notifyChange(plain);
  }, [notifyChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Enter") {
        const el = divRef.current;
        if (el) {
          savedScrollTopRef.current = el.scrollTop;
          skipSaveScrollRef.current = true; // don't overwrite scroll in handleInput
          justInsertedLineBreakRef.current = true; // so useLayoutEffect scrolls to show new line
          scrollToBottomNextResizeRef.current = true; // also scroll after resize (more reliable)
        }
        e.preventDefault();
        document.execCommand("insertLineBreak");
      }
    },
    []
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData("text/plain");
      if (!pasted) return;

      const el = divRef.current;
      if (!el) return;
      savedScrollTopRef.current = el.scrollTop;
      const { start, end } = getSelectionOffsets(el);
      const plain = getTextContent(el);
      // Keep pasted newlines; allow length over maxChars so excess shows in red
      const next = plain.slice(0, start) + pasted + plain.slice(end);
      notifyChange(next);
      const newCursor = Math.min(start + pasted.length, next.length);
      pendingSelectionRef.current = { start: newCursor, end: newCursor };
    },
    [notifyChange]
  );

  const isPlaceholderVisible = value.trim().length === 0;

  const moveCaretToStart = useCallback(() => {
    const el = divRef.current;
    if (!el) return;
    try {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(true);
      const sel = window.getSelection();
      if (!sel) return;
      sel.removeAllRanges();
      sel.addRange(range);
    } catch {
      // ignore
    }
  }, []);

  return (
    <div
      className="relative w-full"
      style={{
        maxHeight: MAX_HEIGHT_PX,
        overflow: "hidden",
      }}
    >
      {isPlaceholderVisible ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 text-gray-400"
          style={{
            fontSize: FONT_SIZE,
            lineHeight: LINE_HEIGHT,
          }}
        >
          {placeholder}
        </div>
      ) : null}
      <div
        ref={divRef}
        contentEditable={!readOnly}
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onFocus={() => {
          if (isPlaceholderVisible) {
            // Ensure caret is at the beginning, not after any placeholder overlay.
            requestAnimationFrame(moveCaretToStart);
          }
          if (readOnly && onFocusProp) {
            onFocusProp();
            divRef.current?.blur();
          }
        }}
        className={`w-full resize-none border-none outline-none ${className || "text-black"} min-h-[1.5em] overflow-y-auto scrollbar-hidden focus:outline-none whitespace-pre-wrap break-words ${readOnly ? "cursor-not-allowed" : ""}`}
        style={{
          fontSize: FONT_SIZE,
          lineHeight: LINE_HEIGHT,
          padding: 0,
          boxSizing: "border-box",
          caretColor: charCount > maxChars ? "#ef4444" : "#000",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      />
    </div>
  );
});

export default CreatePostTextArea;
