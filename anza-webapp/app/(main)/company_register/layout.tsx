"use client";
import { useRouter } from "next/navigation";
import { IoIosArrowBack } from "react-icons/io";

export default function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="flex flex-col  min-h-screen bg-white p-6">
      <div>
        <div className="flex items-center gap-2 mt-3">
          <IoIosArrowBack
            className="text-[#1C1C1C] cursor-pointer"
            size={24}
            onClick={() => router.back()}
          />
          <h1 className="text-xl lg:text-3xl font-semibold text-[#1C1C1C]">
            Create Company account
          </h1>
        </div>

        <p className="text-[#8E8E8E] mb-6 ml-1">
          Establish your professional presence.
        </p>
      </div>
      <div className="flex w-full h-screen">{children}</div>
    </div>
  );
}
