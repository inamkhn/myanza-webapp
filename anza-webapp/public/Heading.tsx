"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { IoIosArrowBack } from "react-icons/io";

type HeadingProps = {
  tag?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  text: string;
  className?: string;
  button?: boolean;
  buttonText?: string;
  mainButtonClick?: string;
};

export default function Heading({
  tag = "h2",
  text,
  className = "",
  button,
  buttonText,
}: HeadingProps) {
  const Tag = tag;
  const router = useRouter();

  // Default responsive text size
  const defaultStyles =
    "text-lg  md:text-xl  font-semibold flex items-center text-start justify-start gap-2";

  return (
    <div className="flex items-center justify-between w-full mb-1 md:mb-3">
      <Tag className={`${className ? className : defaultStyles}`}>
        <span
          onClick={() => router.back()}
          className="flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-80"
        >
          <IoIosArrowBack size={16} />
          {text}
        </span>
      </Tag>
      {button ||
        (buttonText && (
          <div
            onClick={() => {
              if (buttonText === "Go Back") {
                router.back();
              }
            }}
          >
            <button
              className={`bg-[#3F51B5] px-1 text-white py-1 rounded-full cursor-pointer`}
            >
              <p>{buttonText}</p>
            </button>
          </div>
        ))}
    </div>
  );
}
