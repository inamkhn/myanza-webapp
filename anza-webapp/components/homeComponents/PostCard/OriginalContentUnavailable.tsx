"use client";

import React from "react";
import { HiOutlineLockClosed } from "react-icons/hi2";
import { LockIcon } from "@/components/icons";

type Props = {
  className?: string;
  title?: string;
};

const toTitleCase = (text: string) => {
  return text
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export default function OriginalContentUnavailable({
  className = "bg-[#E6E6E6] opacity-[20%]",
  title = "Original Content Is Unavailable.", 
}: Props) {
  return (
    <div
      className={[
        "w-full rounded-2xl h-20 md:h-auto p-2 overflow-hidden space-y-3 border relative border-gray-200 mt-2",       
      ].join(" ")}
    >
      {/* <div className=" rounded-xl p-4 space-y-4 "> */}
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className={`w-[40px] h-[40px] rounded-full ${className }`} />
        <div className="flex-1 space-y-2">
          <div className={`h-3 w-24 rounded ${className}`} />
          <div className={`h-2 w-32 rounded ${className}`} />
        </div>
  
      </div>

      {/* Text */}
      <div className="space-y-2 ">
        <div className="flex left-0 z-20 absolute h-8 w-full inset-y-[30%] md:inset-y-[40%] sm items-center justify-center gap-1 sm:gap-2 text-gray-700">
          {/* <HiOutlineLockClosed className=" h-6 w-6 text-gray-600 animate-pulse" /> */}
          <LockIcon />
          <span className=" text-[12px]  sm:text-[16px]    text-[#8E8E8E] ">{toTitleCase(title )}</span>
        </div>
        <div className={`h-3 w-[90%] rounded ${className}`} />
        <div className={`h-3 w-1/2 rounded ${className}`} />
        <div className={`h-3 w-4/4 rounded ${className}`} />
      </div>
      </div>
    // </div>
  );
}
