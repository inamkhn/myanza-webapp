"use client";

import { NewAnzaLogoStable } from "../icons";

export default function RefreshingLogo({ active }: { active: boolean }) {
  return (
    <div className="h-6 flex items-center justify-center">
      <div
        className={`transition-all duration-300 animate-pulse ${
          active ? "animate-logo-spin opacity-100" : "opacity-0"
        }`}
      >
        <NewAnzaLogoStable width={30} height={32} />
      </div>
    </div>
  );
}
