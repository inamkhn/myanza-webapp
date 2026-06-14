"use client";

import { useRouter } from "next/navigation";
import { FaArrowRightLong } from "react-icons/fa6";

export default function VerificationPrompt() {
  const router = useRouter();

  return (
    <div
      onClick={() => router.push("/user-type")}
      className="cursor-pointer rounded-xl bg-gradient-to-r from-[#3F51B5] to-[#c92db4] text-white shadow-md hover:shadow-lg transition-all active:scale-[0.98] overflow-hidden"
    >
      <div className="relative  py-1 md:py-2 md:pl-4  md:min-h-[100px] min-h-[80px] md:max-w-[330px] lg:max-w-[300px] xl:max-w-[340px] max-w-[220px] flex flex-col justify-between">
        {/* LARGE SCREENS */}
        <div className="hidden sm:block max-w-[90%]">
          <h2 className="text-md font-semibold mb-1">
            Get verified. Be trusted.
          </h2>
          <p className="text-sm text-white/90 ">
            Verification helps others recognise you as a real and trusted member
            of the community.
          </p>
        </div>
        {/* MOBILE SCREENS */}
        <div className="block sm:hidden px-2 py-1 flex-col items-center justify-center">
          <h2 className="text-sm font-semibold  text-start">
            Get verified. Be trusted.
          </h2>
          <p className="text-xs text-white/90 text-start ">
            Verification helps others know you’re authentic.
          </p>
        </div>

        {/* Arrow Bottom Right */}
        <div className="absolute md:bottom-2 bottom-1 right-3 md:right-5">
          <FaArrowRightLong className="text-white/95 " />
        </div>
      </div>
    </div>
  );
}

// For InProgress Status
export function InProgressVerificationPrompt() {
  return (
    <div className="rounded-xl bg-gradient-to-r from-[#3F51B5] to-[#c92db4] text-white shadow-md hover:shadow-lg transition-all active:scale-[0.98] overflow-hidden">
      <div className="relative py-1 md:py-3 md:pl-4 md:min-h-[100px] min-h-[80px] md:max-w-[300px] lg:max-w-[300px] xl:max-w-[340px] max-w-[240px] flex flex-col justify-between">
        {/* LARGE SCREENS */}
        <div className="hidden sm:block max-w-[90%]">
          <h2 className="text-md font-semibold mb-1 ">Request under review</h2>
          <p className="text-sm text-white/90 ">
            We’re taking a moment to review your details. You’ll hear from us
            soon.
          </p>
        </div>
        {/* MOBILE SCREENS */}
        <div className="block sm:hidden  px-4 py-1 flex-col items-center justify-center ">
          <h2 className="text-sm font-semibold leading-tight text-start  py-1">
            Request under review
          </h2>
          <p className="text-xs text-white/90  text-start  ">
            We’re taking a moment to review your details. You’ll hear from us
            soon.
          </p>
        </div>
      </div>
    </div>
  );
}

// For Rejected Status
export function RejectedVerificationPrompt() {
  const router = useRouter();
  return (
    <div
      onClick={() => router.push("/user-type")}
      className="cursor-pointer rounded-xl bg-gradient-to-r from-[#3F51B5] to-[#c92db4] text-white shadow-md hover:shadow-lg transition-all active:scale-[0.98] overflow-hidden"
    >
      <div className="relative py-4 px-6 md:min-h-[100px] min-h-[80px] md:max-w-[330px] lg:max-w-[300px] xl:max-w-[340px] max-w-[220px] flex flex-col justify-between gap-4">
        {/* LARGE SCREENS */}
        <div className="hidden sm:block max-w-[90%]">
          <h2 className="text-md font-semibold mb-1">
            Verification unsuccessful
          </h2>
          <p className="text-sm text-white/90 ">
            We couldn’t verify your information. Please resubmit your request.
          </p>
        </div>
        {/* MOBILE SCREENS */}
        <div className="block sm:hidden px-2 py-1 flex-col items-center justify-center">
          <h2 className="text-sm font-semibold  text-start">
            Verification unsuccessful
          </h2>
          <p className="text-xs text-white/90 text-start ">
            We couldn’t verify your information. Please resubmit your request.
          </p>
        </div>

        {/* Arrow Bottom Right */}
        <div className="absolute md:bottom-2 bottom-1 right-3 md:right-5">
          <FaArrowRightLong className="text-white/95 " />
        </div>
      </div>
    </div>
  );
}
