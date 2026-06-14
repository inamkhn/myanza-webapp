"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

export default function UserTypeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Hide logo only on this path
  const hideLogo =
    pathname === "/verify/verification-session" ||
    pathname === "/verify/success";

  return (
    <div className="flex items-center justify-center min-h-screen bg-white px-[4%]">
      <div
        className="w-full max-w-[1536px] flex flex-col lg:flex-row items-center justify-between border-2 border-neutral-200
       rounded-2xl lg:rounded-[56px] lg:max-h-[881px] p-2 md:p-6 xl:px-[80px] lg:py-[30px] 2xl:py-[74px] gap-2 bg-white"
      >
        {/* Logo section */}
        {!hideLogo && (
          <div className="w-full flex justify-center lg:justify-start">
            <Image
              src="/icons/authPageLogo2.png"
              alt="Logo"
              width={400}
              height={280}
              unoptimized
              className="w-auto xl:w-full xl:h-full max-w-[180px] lg:max-w-[400px] h-[110px] lg:h-[280px] object-contain"
              priority
            />
          </div>
        )}

        {/* Auth form area */}
        <div
          className={`flex w-full max-w-[817px] flex-col h-full px-2 py-0 md:p-6 xl:px-10 2xl:py-12 rounded-[40px] text-black gap-2 ${
            hideLogo ? "border-none" : "md:border md:border-neutral-200"
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
