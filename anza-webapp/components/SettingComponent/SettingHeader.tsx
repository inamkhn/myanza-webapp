"use client";

import { useRouter } from "next/navigation";
import { IoIosArrowBack } from "react-icons/io";

export const SettingHeader = ({
  headerName,
  buttonName,
  onClick,
}: {
  headerName: string;
  buttonName?: string;
  onClick?: () => void;
}) => {
  const router = useRouter();
  return (
    <div className="flex items-center gap-5">
      <IoIosArrowBack
        size={24}
        className="text-black cursor-pointer"
        onClick={() => {
          router.back();
        }}
      />
      <div className="flex items-center w-full justify-between">
        <h1 className="text-lg lg:text-2xl font-bold text-black">
          {headerName}
        </h1>
        {buttonName && (
          <button
            onClick={onClick}
            className="bg-[#3F51B5] text-white px-2 lg:px-5 py-0.5 lg:py-1 rounded-full font-medium hover:bg-[#2e3eaa] transition-colors"
          >
            {buttonName}
          </button>
        )}
      </div>
    </div>
  );
};
