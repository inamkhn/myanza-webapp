"use client";

import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { useState, useEffect } from "react";
import { RootState } from "@/redux/store";
import { getImageUrl } from "@/utils/Helper";
import Image from "next/image";
import { TextShowOnProfile } from "@/components/common/TextShowOnProfile";
import { CopyIcon, DangerIcon } from "../icons";
import Toast from "../common/TostComponent";
import { LuDownload } from "react-icons/lu";
import { VerificationStatusData } from "@/utils/types";
import { UserVerificationStatus } from "@/utils/enum";

interface VerificationData {
  phrase: string;
  profileImage: string;
  username: string;
  verifiedBadge: string;
}

interface VerifySuccessComponentProps {
  verificationData?: VerificationData;
  verificationSecret?: string | null;
  verificationStatusData?: VerificationStatusData;
  fingerStatus?: boolean;
}

export default function VerifySuccessComponent({
  verificationData,
  verificationSecret,
  verificationStatusData,
  fingerStatus,
}: VerifySuccessComponentProps) {
  const router = useRouter();
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const [copyToastVisible, setCopyToastVisible] = useState(false);

  // ✅ Use verification phrase from props (from API response) or fallback
  const [feedback, setFeedback] = useState<string>("");

  useEffect(() => {
    if (verificationSecret && !fingerStatus) {
      setFeedback(verificationSecret);
    }
  }, [verificationSecret, fingerStatus]);

  // ✅ Update feedback when verificationData changes
  useEffect(() => {
    if (verificationData?.phrase) {
      setFeedback(verificationData.phrase);
    }
  }, [verificationData?.phrase]);

  // ✅ Use verification data from API response if available, otherwise use current user data
  const profile = currentUser?.profile;
  const username =
    verificationData?.username ||
    (profile && "username" in profile
      ? (profile as { username: string }).username
      : "");
  const profileImage =
    verificationData?.profileImage ||
    (profile && "profileImage" in profile
      ? (profile as { profileImage: string | null }).profileImage
      : null);
  const displayName =
    profile && "displayName" in profile
      ? (profile as { displayName: string }).displayName
      : profile && "name" in profile
        ? (profile as { name: string }).name
        : "";

  // Get first letter for fallback avatar
  const firstLetter = displayName?.charAt(0).toUpperCase() || "U";

  // Navigate to user profile
  const handleViewProfile = () => {
    if (username) {
      router.push(`/profile/${username}`);
    } else {
      router.push("/");
    }
  };

  // Handle copy to clipboard
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(feedback);
      setCopyToastVisible(true);
      // Optional: Show a toast notification here
    } catch (err) {
      console.error("Failed to copy text:", err);
      setCopyToastVisible(true);
    }
  };

  // Handle download verification phrase
  const handleDownload = () => {
    if (!feedback) return;

    const blob = new Blob([feedback], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    // link.download = "verification-phrase.txt";
     link.download = `${username || "username"}-verification-phrase.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-1 md:px-4 w-full">
      {verificationStatusData?.getVerificationStatus?.status ===
        UserVerificationStatus.VERIFIED && (
        <Image
          src={"/images/verify.png"}
          alt="Verified Badge"
          width={70}
          height={70}
          unoptimized
        />
      )}
      {/* ✅ Heading */}
      <h1 className="text-2xl md:text-2xl font-bold text-black mb-3 text-center">
        {`${verificationStatusData?.getVerificationStatus?.title}`}
      </h1>

      {/* ✅ Subtitle - show message with \n as line breaks */}
      <p className="text-base md:text-lg text-gray-500 text-center mb-8 max-w-4xl whitespace-pre-line w-full">
        {verificationStatusData?.getVerificationStatus?.message ?? ""}
      </p>

      {/* ✅ Profile button with image, username, and arrow */}
      <button
        onClick={handleViewProfile}
        className="cursor-pointer flex items-center gap-3 bg-[#3F51B5] hover:bg-[#3f51b5ed] text-white rounded-full md:px-2 md:py-2 px-2 py-1 transition-colors shadow-lg w-full max-w-sm"
      >
        {/* Profile picture */}
        <div className="flex-shrink-0 w-10 h-10">
          {profileImage ? (
            <Image
              src={getImageUrl(profileImage)}
              alt={displayName || "Profile"}
              width={40}
              height={40}
              unoptimized
              className="rounded-full object-cover border-2 border-white w-10 h-10"
            />
          ) : (
            <div className="w-12 h-8">
              <TextShowOnProfile
                firstLetter={firstLetter}
                width={10}
                height={10}
                textSize="lg"
              />
            </div>
          )}
        </div>

        {/* Username */}
        <span className="flex-1 text-left font-medium text-lg">
          @{username || "username"}
        </span>

        {/* Right arrow icon - white for blue background */}
        <div className="flex-shrink-0">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M8.91016 19.9201L15.4302 13.4001C16.2002 12.6301 16.2002 11.3701 15.4302 10.6001L8.91016 4.08008"
              stroke="white"
              strokeWidth="1.5"
              strokeMiterlimit="10"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </button>
      {verificationStatusData?.getVerificationStatus?.status ===
        UserVerificationStatus.VERIFIED &&
        !verificationStatusData?.getVerificationStatus?.secretIssued && (
          <>
            <div className="flex flex-col items-center justify-center  mt-2 md:mt-6 gap-2">
              <DangerIcon />
              <p className="text-xs text-[#3F51B5] md:text-sm  text-center max-w-lg">
                This verification token will not be shown again. Losing it means
                you&apos;ll have to restart the verification process.
              </p>
            </div>
            <div className="mt-6 w-full max-w-xl relative  max-h-[84px]">
              <textarea
                value={feedback}
                rows={3}
                readOnly
                className="w-full border-2 border-neutral-200 rounded-lg p-2 pr-10 outline-none text-black resize-none text-xs md:text-sm"
              ></textarea>
              <button
                type="button"
                onClick={handleDownload}
                aria-label="Download verification phrase"
                className="absolute right-2 top-2 p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <LuDownload className="text-btnColor text-xl" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy verification phrase"
                className="absolute right-2 bottom-2 p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <CopyIcon />
              </button>
            </div>
          </>
        )}
      {copyToastVisible && (
        <Toast
          message={"Verification token copied to clipboard!"}
          onClose={() => setCopyToastVisible(false)}
        />
      )}
    </div>
  );
}
