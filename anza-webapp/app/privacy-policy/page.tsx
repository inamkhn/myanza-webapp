import Link from "next/link";
import Image from "next/image";
import { NewAnzaLogo } from "@/components/icons";

function Icon({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#3F51B5]">
      {children}
    </span>
  );
}

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-[#F7F8FB] text-[#0F172A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Top brand row */}
        <div className="flex items-center gap-2">
          <NewAnzaLogo width={30} height={34} />
          <span className="text-sm sm:text-base font-semibold text-slate-700">
            MyAnza
          </span>
        </div>

        {/* Header */}
        <header className="">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#3F51B5] hover:underline"
          >
            <span aria-hidden>←</span>
            Back to home
          </Link>

          <h1 className="mt-4 text-xl md:text-2xl xl:text-3xl font-semibold md:font-extrabold tracking-tight">
            Privacy Policy
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Effective Date: {new Date().getFullYear()}
          </p>
          <div className="mt-3 h-[3px] w-10 rounded-full bg-[#3F51B5]" />
        </header>

        {/* Content */}
        <section className="mt-8 sm:mt-10 space-y-5 sm:space-y-6">
          {/* Priority intro card */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <Icon>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden
                >
                  <path
                    d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 5.65-7 10-7 10Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
              </Icon>
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">
                  Your privacy is our priority at MyAnza.
                </p>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  This Privacy Policy explains how MyAnza manages user
                  information across its web application. The mobile application
                  is under development and is not yet publicly available.
                </p>
              </div>
            </div>
          </div>

          {/* Data collection and usage */}
          <div className="rounded-2xl border border-slate-200/70 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-slate-200/70">
              <Icon>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden
                >
                  <path
                    d="M4 6h16M4 12h16M4 18h10"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </Icon>
              <h2 className="font-semibold text-slate-900">
                Data Collection and Usage
              </h2>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              <div className="rounded-xl bg-[#F3F6FF] border border-[#E4E9FF] p-4">
                <p className="text-sm font-semibold text-slate-900">
                  MyAnza follows a minimal data collection approach:
                </p>
                <ul className="mt-2 text-sm text-slate-600 leading-relaxed list-disc pl-5 space-y-1">
                  <li>
                    No personal data is stored beyond what is required for basic
                    platform functionality.
                  </li>
                  <li>Users may access the platform in three modes:</li>
                </ul>
                <ul className="mt-2 text-sm text-slate-600 leading-relaxed space-y-1">
                  <li>- Verified User (identity verification required)</li>
                  <li>- Non-Verified User (email-based access)</li>
                  <li>- Guest User (no registration required)</li>
                </ul>
              </div>

              <div className="rounded-xl bg-white border border-slate-200/70 p-4">
                <p className="text-sm font-semibold text-slate-900">
                  For identity verification:
                </p>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Identification data is used strictly for verification. Data is
                  automatically deleted immediately after verification. No
                  verification data is stored, reused, or shared.
                </p>
              </div>
            </div>
          </div>

          {/* Identity verification single row card */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <Icon>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden
                >
                  <path
                    d="M12 2 20 6v6c0 5-3.4 9.4-8 10-4.6-.6-8-5-8-10V6l8-4Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
              </Icon>
              <div className="min-w-0">
                <h2 className="font-semibold text-slate-900">
                  Identity Verification
                </h2>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  Identification data is used strictly for verification and is
                  automatically deleted immediately after verification.
                </p>
              </div>
            </div>
          </div>

          {/* Cookie management */}
          <div className="rounded-2xl border border-slate-200/70 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-slate-200/70">
              <Icon>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden
                >
                  <path
                    d="M21 13a8 8 0 1 1-8-8c0 4 4 4 4 4s0 4 4 4Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9 9h.01M12 12h.01M8 14h.01"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </Icon>
              <h2 className="font-semibold text-slate-900">Cookie Management</h2>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                The platform uses cookies to ensure optimal performance and a
                streamlined user experience. Cookies are categorized as follows:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="rounded-xl border border-slate-200/70 bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">
                      Essential Cookies
                    </p>
                    <span className="text-[10px] font-semibold rounded-full bg-[#EEF2FF] text-[#3F51B5] px-2 py-1">
                      Always Active
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Necessary for core website functions, such as authentication
                    and security preferences.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/70 bg-white p-4">
                  <p className="text-sm font-semibold text-slate-900">
                    Optional Cookies
                  </p>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Analytics and preference cookies that help us improve your
                    experience.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/70 bg-white p-4">
                <p className="text-sm font-semibold text-slate-900">
                  Manage your cookie preferences
                </p>
                <ul className="mt-2 text-sm text-slate-600 leading-relaxed list-disc pl-5 space-y-1">
                  <li>
                    Reject All Cookies - Disable all non-essential cookies
                  </li>
                  <li>
                    Accept All Cookies - Enable all cookies, including optional
                    categories
                  </li>
                </ul>
              </div>

              <p className="text-xs text-center text-slate-500">
                Users may modify their preferences at any time through the
                Cookie Consent Page, ensuring ongoing transparency and
                compliance.
              </p>
            </div>
          </div>

          {/* Data sharing + security */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-6 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">Data Sharing</p>
              <ul className="mt-3 text-sm text-slate-600 leading-relaxed list-disc pl-5 space-y-1">
                <li>No user data is sold, rented, or traded with third parties</li>
                <li>
                  No personal data is transferred for commercial purposes
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-6 shadow-sm">
              <p className="text-sm font-semibold text-slate-900">Data Security</p>
              <ul className="mt-3 text-sm text-slate-600 leading-relaxed list-disc pl-5 space-y-1">
                <li>Secure handling of temporary data</li>
                <li>Immediate deletion after verification</li>
              </ul>
            </div>
          </div>

          {/* Platform scope */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-6 shadow-sm">
            <p className="text-sm font-semibold text-slate-900">Platform Scope</p>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              This policy currently governs our web application and will apply
              to the mobile ecosystem upon release.
            </p>
          </div>

          {/* Notice strip */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-6 shadow-sm">
            <p className="text-[11px] sm:text-xs text-center text-slate-500">
              <span className="font-semibold text-slate-600">NOTICE:</span> A
              more detailed, comprehensive policy is currently being finalized
              and will be released shortly.
            </p>
          </div>
        </section>
      </div>

      {/* Footer bar (like screenshot) */}
      <footer className="mt-14 bg-[#EEF2FF]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-500">
            <div>
              <p>© {new Date().getFullYear()} MyAnza. All rights reserved.</p>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs sm:text-sm">
              <Link href="/privacy-policy" className="hover:text-slate-700">
                Privacy Policy
              </Link>
              <Link href="/cookie-policy" className="hover:text-slate-700">
                Cookie Policy
              </Link>
              <Link href="/impressum" className="hover:text-slate-700">
                Impressum (Legal)
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}

