"use client";

import { NewAnzaLogoStable } from "../icons";

export default function PageLoader() {
  return (
    <div className="fixed inset-0 z-[9999] bg-white flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="animate-bounce">
          <NewAnzaLogoStable width={80} height={72} />
        </div>
      </div>
    </div>
  );
}
