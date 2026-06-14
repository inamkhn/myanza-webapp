import Link from "next/link";
import { NewAnzaLogo } from "@/components/icons";

export default function ImpressumPage() {
  return (
    <main className="min-h-screen bg-[#F7F8FB] text-[#0F172A]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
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
            Impressum (Legal)
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-600">
            Legal information and disclosure for MyAnza services.
          </p>
        </div>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
            
            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 text-sm">
              <div>
               <p>MyAnza Product of <Link href="https://schoq.com" className="text-[#3F51B5] hover:underline" target="_blank">Schoq UG</Link></p>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Registered office
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                Berlin, Germany
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Address
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                Bochumer Str. 17 10555 Berlin, Germany
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Email
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                  <a
                    className="text-[#3F51B5] hover:underline"
                    href="mailto:support@myanza.com"
                  >
                    support@myanza.com
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Phone
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                +4917622569816
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Responsible person
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                Marie Louise Schneider
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#EEF2FF] to-white p-5 sm:p-7 shadow-sm">
            <h2 className="text-base sm:text-lg font-semibold">
              Data protection
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              We process personal data in accordance with applicable data
              protection laws. Learn more in our Privacy Policy.
            </p>
            <Link
              href="/privacy-policy"
              className="mt-5 inline-flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              <span>Privacy Policy</span>
              <span aria-hidden>→</span>
            </Link>
          </div>
        </section>

        <section className="mt-4 sm:mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
            <h2 className="text-base sm:text-lg font-semibold">
              Liability disclaimer
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            Users are solely responsible for the content they post on MyAnza. By posting, users confirm that they own the content or have the necessary rights and permissions to share it.

Schoq provides hosting and display of user content strictly for platform functionality and does not assume responsibility for its legality, ownership, or any disputes arising from it.

Schoq reserves the right to remove or restrict content that violates applicable laws or platform policies.

            </p>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              We reserve the right to remove or restrict content that violates
              applicable laws or platform policies.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm">
            <h2 className="text-base sm:text-lg font-semibold">
              Copyright notice
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              MyAnza and its platform content are protected by intellectual
              property laws. User-generated content remains the property of its
              respective authors.
            </p>
          </div>
        </section>
      </div>

      {/* Footer bar (same as Privacy Policy) */}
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

