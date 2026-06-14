"use client";
import { BsPatchCheckFill } from "react-icons/bs";
import { useRouter } from "next/navigation";
import { VerifiedBadge } from "@/components/icons";

// ── Reusable check icon ──────────────────────────────────────────────────────
function CheckIcon({ active }: { active: boolean }) {
  return (
    <span
      className={`flex-shrink-0 w-[18px] h-[18px] flex items-center justify-center rounded-full
        ${active ? "bg-[#3F51B5] border-[#3F51B5]" : "bg-[#E0E0E0] border-[#E0E0E0]"} border`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="w-3 h-3"
        fill="none"
        viewBox="0 0 24 24"
        stroke="white"
        strokeWidth={3}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    </span>
  );
}

// ── Feature list item ─────────────────────────────────────────────────────────
function Feature({ text, active }: { text: string; active: boolean }) {
  return (
    <li className="flex gap-3 items-center">
      <CheckIcon active={active} />
      <span className={`text-sm leading-6 ${active ? "text-[#1C1C1C]" : "text-[#ADADAD]"}`}>
        {text}
      </span>
    </li>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ExperiencePlans() {
  const router = useRouter();

  const basicFeatures = [
    { text: "End-to-End Encryption", active: true },
    { text: "Can like post", active: true },
    { text: "Priority Privacy Protection", active: true },
    { text: "Can share Post", active: true },
    { text: "Can post", active: false },
    { text: "Can Repost", active: false },
    { text: "Can Comment", active: false },
    { text: "Account Trust Badge", active: false },
    { text: "Direct Message to a User", active: false },
    { text: "Full Access", active: false },
  ];

  const verifiedFeatures = [
    { text: "Can post" },
    { text: "Can Comment" },
    { text: "End-to-End Encryption" },
    { text: "Priority Privacy Protection" },
    { text: "Account Trust Badge" },
    { text: "Full Access" },
    { text: "Direct Message to a User" },
    { text: "Can Write Caption on Sharing a Post" },
  ];

  return (
    <div className="px-4 md:px-6">
      <div className="w-full flex flex-col py-6 md:py-10">

        {/* ── Heading ── */}
        <div className="max-w-2xl mb-8">
          <h2 className="text-lg md:text-lg font-bold text-[#1C1C1C]">
            Choose Your Experience: Basic vs Verified
          </h2>
          <p className="text-gray-400 mt-2 text-[12px] leading-relaxed">
            Upgrade to Verified to unlock the full ANZA experience — complete
            privacy, trusted identity, and enhanced protection. Stay secure, be
            recognized, and connect with confidence.
          </p>
        </div>

        {/* ── Cards ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full max-w-3xl">

          {/* ── BASIC CARD ── */}
          <div className="border border-gray-200 rounded-3xl shadow-sm p-4 flex flex-col bg-white">
            {/* Title */}
            <h3 className="text-[18px] font-semibold text-[#1C1C1C] tracking-tight">
              Basic
            </h3>

            {/* Divider */}
            <hr className="my-5 border-gray-200" />

            {/* Features */}
            <h4 className="text-[18px] font-bold text-[#1C1C1C] mb-4">
              What's Include?
            </h4>
            <ul className="space-y-3 flex-1">
              {basicFeatures.map((item, i) => (
                <Feature key={i} text={item.text} active={item.active} />
              ))}
            </ul>
          </div>

          {/* ── VERIFIED CARD ── */}
          <div className="border-1 border-[#3F51B5] rounded-3xl shadow-sm p-4 flex flex-col bg-[#FEF6FF]">
            {/* Title */}
            <h3 className="text-[18px] font-semibold text-[#3F51B5] tracking-tight flex items-center gap-2">
              Verified
              <VerifiedBadge/>
            </h3>

            {/* Divider */}
            <hr className="my-5 border-[#C8BFFF]" />

            {/* Features */}
            <h4 className="text-[18px] font-bold text-[#1C1C1C] mb-4">
              What's Include?
            </h4>
            <ul className="space-y-3 flex-1">
              {verifiedFeatures.map((item, i) => (
                <Feature key={i} text={item.text} active={true} />
              ))}
            </ul>

            {/* CTA */}
            <button
              onClick={() => router.push("/location")}
              className="mt-8 w-full bg-[#3F51B5] cursor-pointer text-white py-3.5 rounded-full font-semibold text-base hover:bg-[#3545a0] transition-colors"
            >
              Let's verify
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
