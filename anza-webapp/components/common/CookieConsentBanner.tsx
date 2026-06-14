"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CookieIcon } from "../icons";

const STORAGE_KEY = "anza_cookie_consent";

type CookiePrefs = {
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
};

function parseStoredPrefs(): CookiePrefs | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw?.startsWith("custom:")) return null;
    const parsed = JSON.parse(raw.slice("custom:".length)) as Partial<CookiePrefs>;
    return {
      functional: Boolean(parsed.functional),
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
    };
  } catch {
    return null;
  }
}

function ToggleRow({
  on,
  onToggle,
  disabled,
  labelBeside,
}: {
  on: boolean;
  onToggle?: () => void;
  disabled?: boolean;
  /** e.g. "Always Active" shown to the left of the switch (Strictly Necessary) */
  labelBeside?: string;
}) {
  return (
    <div
      className={`flex shrink-0 items-center gap-2 ${labelBeside ? "flex-row" : "flex-col items-end gap-1"}`}
    >
      {labelBeside && (
        <span className="whitespace-nowrap text-xs font-medium text-[#3F51B5]">
          {labelBeside}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={disabled}
        onClick={onToggle}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
          on ? "bg-[#3F51B5]" : "bg-[#D1D5DB]"
        } ${disabled ? "cursor-default opacity-90" : "cursor-pointer"}`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${
            on ? "left-5" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}

function CategoryCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 md:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="text-sm font-bold text-[#1C1C1C] md:text-base">
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-[#6B7280]">{description}</p>
          {/* <Link
            href="/cookie-policy"
            className="inline-block text-sm font-medium text-[#3F51B5] underline decoration-[#3F51B5]/40 underline-offset-2 hover:decoration-[#3F51B5]"
          >
            View details
          </Link> */}
        </div>
        <div className="flex justify-end sm:pt-0">{children}</div>
      </div>
    </div>
  );
}

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [functional, setFunctional] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  const applyPrefsToState = (p: CookiePrefs) => {
    setFunctional(p.functional);
    setAnalytics(p.analytics);
    setMarketing(p.marketing);
  };

  const persist = (value: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // ignore
    }
    setVisible(false);
    setPreferencesOpen(false);
  };

  const persistCustom = (prefs: CookiePrefs) => {
    persist(`custom:${JSON.stringify({ essential: true, ...prefs })}`);
  };

  const handleAcceptAll = () => persist("all");

  const handleRejectAll = () => persist("essential");

  const handleRejectNonEssential = () =>
    persistCustom({ functional: false, analytics: false, marketing: false });

  const handleSavePreferences = () =>
    persistCustom({ functional, analytics, marketing });

  const handleAcceptAllFromModal = () => {
    setFunctional(true);
    setAnalytics(true);
    setMarketing(true);
    persistCustom({ functional: true, analytics: true, marketing: true });
  };

  const openPreferences = () => {
    const saved = parseStoredPrefs();
    if (saved) applyPrefsToState(saved);
    setPreferencesOpen(true);
  };

  const closePreferences = () => setPreferencesOpen(false);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[1010] ${
        preferencesOpen
          ? "flex items-center justify-center p-4 sm:p-6"
          : "flex items-end justify-center px-3 pb-4 pt-16 sm:px-6 sm:pb-8 md:pb-10"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={
        preferencesOpen ? "cookie-prefs-title" : "cookie-consent-title"
      }
      aria-describedby={
        preferencesOpen ? "cookie-prefs-desc" : "cookie-consent-desc"
      }
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[3px]"
        aria-hidden
      />

      {preferencesOpen ? (
        <div className="relative z-[1] flex max-h-[min(90vh,880px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_20px_60px_rgba(0,0,0,0.15)]">
          <div className="border-b border-[#F3F4F6] px-5 py-5 md:px-8 md:py-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <CookieIcon className="h-9 w-9 shrink-0 md:h-10 md:w-10" />
                <h2
                  id="cookie-prefs-title"
                  className="text-lg font-bold text-[#1C1C1C] md:text-xl"
                >
                  Cookie Preferences
                </h2>
              </div>
              <button
                type="button"
                onClick={closePreferences}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#1C1C1C]"
                aria-label="Close cookie preferences"
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <p
              id="cookie-prefs-desc"
              className="mt-4 text-sm leading-relaxed text-[#6B7280] md:text-[15px]"
            >
              You can choose which types of cookies you allow. You can change
              or withdraw your consent at any time. We use cookies to improve
              your experience and analyze traffic.
            </p>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 md:space-y-4 md:px-8 md:py-5">
            <CategoryCard
              title="Strictly Necessary"
              description="These cookies are essential for the website to function properly and cannot be switched off."
            >
              <ToggleRow on disabled labelBeside="Always Active" />
            </CategoryCard>
            <CategoryCard
              title="Functional"
              description="Enable additional features and improve your experience on our My Anza"
            >
              <ToggleRow on={functional} onToggle={() => setFunctional((v) => !v)} />
            </CategoryCard>
            <CategoryCard
              title="Analytics"
              description="Help us understand how visitors interact with the website to improve performance."
            >
              <ToggleRow on={analytics} onToggle={() => setAnalytics((v) => !v)} />
            </CategoryCard>
            {/* <CategoryCard
              title="Marketing"
              description="Used to track visitors across websites to display relevant ads for the individual user."
            >
              <ToggleRow on={marketing} onToggle={() => setMarketing((v) => !v)} />
            </CategoryCard> */}
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-[#F3F4F6] bg-[#FAFAFA] px-5 py-4 md:flex-row md:flex-wrap md:items-center md:justify-end md:gap-3 md:px-8 md:py-5">
            <button
              type="button"
              onClick={handleRejectNonEssential}
              className="w-full rounded-lg bg-[#F3F4F6] px-4 py-2.5 text-sm font-semibold text-[#374151] transition hover:bg-[#E5E7EB] md:w-auto"
            >
              Reject Non Essential
            </button>
            <button
              type="button"
              onClick={handleSavePreferences}
              className="w-full rounded-lg bg-[#3F51B5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#354499] md:w-auto"
            >
              Save Preferences
            </button>
            <button
              type="button"
              onClick={handleAcceptAllFromModal}
              className="w-full rounded-lg border-2 border-[#3F51B5] bg-white px-4 py-2.5 text-sm font-semibold text-[#3F51B5] transition hover:bg-[#3F51B5]/5 md:w-auto"
            >
              Accept All
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-[1] w-full max-w-7xl">
          <div className="rounded-[18px] border border-[#E5E7EB] bg-white px-5 py-5 shadow-[0_12px_40px_rgba(0,0,0,0.12)] sm:px-8 sm:py-7 md:px-10 md:py-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
              <div className="flex min-w-0 flex-1 gap-4 sm:gap-5">
                <CookieIcon className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" />
                <div className="min-w-0 flex-1">
                  <h2
                    id="cookie-consent-title"
                    className="text-base font-bold text-[#1C1C1C] sm:text-lg"
                  >
                    We value your privacy
                  </h2>
                  <p
                    id="cookie-consent-desc"
                    className="mt-2 text-sm leading-relaxed text-[#6B7280] sm:text-[15px]"
                  >
                    MyAnza uses cookies and similar technologies to operate the
                    platform, improve your experience, analyze traffic, and
                    personalize content. You can accept all cookies, reject all
                    non-essential cookies, or manage your individual
                    preferences at any time.{" "}
                    <Link
                      href="/cookie-policy"
                      className="font-medium text-[#4B5563] underline decoration-[#9CA3AF] underline-offset-2 transition hover:text-[#1C1C1C]"
                    >
                      Read our Cookie Policy
                    </Link>
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end lg:shrink-0">
                <button
                  type="button"
                  onClick={openPreferences}
                  className="w-full px-1 py-2 text-center text-sm font-medium text-[#6B7280] transition hover:text-[#374151] sm:w-auto sm:py-2 sm:pr-2"
                >
                  Manage Cookies
                </button>
                <button
                  type="button"
                  onClick={handleRejectAll}
                  className="w-full rounded-lg bg-[#F3F4F6] px-5 py-2.5 text-sm font-semibold text-[#374151] transition hover:bg-[#E5E7EB] sm:w-auto"
                >
                  Reject All Cookies
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="w-full rounded-lg bg-[#3F51B5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#354499] sm:w-auto"
                >
                  Accept All Cookies
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
