"use client";
import { useRouter } from "next/navigation";
import { SuccessVerification } from "../icons";
import { useEffect, useState } from "react";

const SuccessComponent = () => {
  const router = useRouter();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkDevice = () => {
      const ua = navigator.userAgent.toLowerCase();
      const isMobileDevice =
        /iphone|ipad|ipod|android|blackberry|windows phone/.test(ua) ||
        window.innerWidth < 768;

      setIsMobile(isMobileDevice);
    };

    checkDevice();
    window.addEventListener("resize", checkDevice);

    return () => window.removeEventListener("resize", checkDevice);
  }, []);

  return (
    <div
      className={`relative w-full px-1 flex flex-col items-center justify-center ${
        !isMobile ? "border border-gray-300 h-screen" : "h-[730px]"
      }`}
    >
      <SuccessVerification />
      <h1 className="text-bold text-black text-lg">Verification Completed</h1>
      <p className="text-md text-gray-400 text-center">
        Your Identity has been successfully verified
      </p>
      <button
        onClick={() => router.push("/")}
        className="text-white text-md font-semibold bg-[#3F51B5] rounded-full p-3 w-[80%] absolute bottom-5 mx-6 "
      >
        Go to Home
      </button>
    </div>
  );
};

export default SuccessComponent;
