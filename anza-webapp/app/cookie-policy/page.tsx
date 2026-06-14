import Link from "next/link";
import { NewAnzaLogo } from "@/components/icons";

export default function CookiePolicyPage() {
  return (
    <main className="flex min-h-[100dvh] min-h-screen w-full flex-col bg-[#F7F8FB] text-[#0F172A]">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {/* Top brand row (same as Privacy Policy) */}
        <div className="flex items-center gap-2">
          <NewAnzaLogo width={30} height={34} />
          <span className="text-sm sm:text-base font-semibold text-slate-700">
            MyAnza
          </span>
        </div>

        <div className="mb-8 sm:mb-10">
         <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#3F51B5] hover:underline"
          >
            <span aria-hidden>←</span>
            Back to home
          </Link>

          <h1 className="mt-5 text-xl md:text-2xl xl:text-3xl font-semibold md:font-extrabold tracking-tight">
            Cookie Policy
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-600">
            How we use cookies and similar technologies on MyAnza.
          </p>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="lg:col-span-2 space-y-4 sm:space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
              <h2 className="text-base sm:text-lg font-semibold">
                1) What cookies are
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                Cookies are small text files stored on your device. They help us
                run the platform, remember preferences, and understand usage.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
              <h2 className="text-base sm:text-lg font-semibold">
                2) How we use cookies
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-600 leading-relaxed">
                <li>- Essential cookies for login and security</li>
                <li>- Preference cookies (language, settings)</li>
                <li>- Analytics cookies to improve performance and UX</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
              <h2 className="text-base sm:text-lg font-semibold">
                3) Your choices
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                You can manage cookies through your browser settings and, where
                available, through the cookie consent/banner controls.
              </p>
            </div>
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#EEF2FF] to-white p-5 sm:p-7 shadow-sm h-fit">
            <h2 className="text-base sm:text-lg font-semibold">Quick links</h2>
            <div className="mt-4 space-y-3">
              <Link
                href="/privacy-policy"
                className="inline-flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 hover:bg-slate-50"
              >
                <span>Privacy Policy</span>
                <span aria-hidden>→</span>
              </Link>
              <Link
                href="/impressum"
                className="inline-flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 hover:bg-slate-50"
              >
                <span>Impressum (Legal)</span>
                <span aria-hidden>→</span>
              </Link>
            </div>
          </aside>
        </section>
      </div>

      {/* Footer bar — pinned to bottom of viewport when content is short */}
      <footer className="mt-14 w-full shrink-0 bg-[#EEF2FF]">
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
