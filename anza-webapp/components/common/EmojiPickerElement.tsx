"use client";

import type { CSSProperties } from "react";
import React, { useEffect, useRef } from "react";

type EmojiClickDetail = {
  emoji?: { unicode?: string };
  unicode?: string;
};

function getUnicode(detail: any): string | null {
  const d = detail as EmojiClickDetail | undefined;
  const u =
    (typeof d?.emoji?.unicode === "string" && d.emoji.unicode) ||
    (typeof d?.unicode === "string" && d.unicode) ||
    null;
  return u;
}

async function ensureEmojiPickerDefined(): Promise<void> {
  if (typeof window === "undefined") return;
  if ((window as any).customElements?.get?.("emoji-picker")) return;

  // Prefer local install if available, but avoid build-time resolution failures:
  // use runtime import via eval, and fall back to CDN if not installed.
  try {
    await (0, eval)('import("emoji-picker-element")');
    return;
  } catch {
    // fall through
  }

  // CDN fallback (still "emoji-picker-element", but loaded as module).
  // If your CSP blocks this, install the package and remove this fallback.
  const existing = document.querySelector(
    'script[data-emoji-picker-element="1"]',
  ) as HTMLScriptElement | null;
  if (existing) return;

  await new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.type = "module";
    s.src = "https://unpkg.com/emoji-picker-element@latest/index.js";
    s.dataset.emojiPickerElement = "1";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load emoji-picker-element"));
    document.head.appendChild(s);
  });
}

export default function EmojiPickerElement(props: {
  onEmojiClick: (emoji: string) => void;
  className?: string;
  style?: CSSProperties;
}) {
  const { onEmojiClick, className, style } = props;
  const elRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    void ensureEmojiPickerDefined();
  }, []);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const onClick = (e: Event) => {
      const ce = e as CustomEvent;
      const unicode = getUnicode((ce as any)?.detail);
      if (unicode) onEmojiClick(unicode);
    };

    el.addEventListener("emoji-click", onClick as any);
    return () => el.removeEventListener("emoji-click", onClick as any);
  }, [onEmojiClick]);

  const themedStyle: CSSProperties = {
    // Force a light theme that matches the app.
    // (emoji-picker-element uses CSS vars for theming)
    colorScheme: "light",
    ...(style ?? {}),
    ...({
      ["--background" as any]: "#ffffff",
      ["--border-color" as any]: "#E5E7EB",
      ["--input-border-color" as any]: "#E5E7EB",
      ["--input-font-color" as any]: "#111827",
      ["--input-placeholder-color" as any]: "#9CA3AF",
      ["--outline-color" as any]: "#3F51B5",
      ["--category-button-color" as any]: "#6B7280",
      ["--category-button-active-color" as any]: "#3F51B5",
      ["--button-hover-background" as any]: "#F3F4F6",
      ["--button-active-background" as any]: "#EEF2FF",
    } as CSSProperties),
  };

  // Avoid TS JSX intrinsic element errors for custom elements (<emoji-picker />)
  return React.createElement("emoji-picker", {
    ref: elRef as any,
    class: className as any,
    style: themedStyle as any,
  });
}

