"use client";
import React, { useEffect, useState } from "react";

export default function WaitingForVerification() {
  const totalSeconds = 300; // 11 minutes = 660 seconds
  const [counter, setCounter] = useState(totalSeconds);

  // capture start time when component mounts
  const [startTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCounter((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? `0${s}` : s}s`;
  };

  const progressPercent = Math.max(
    0,
    Math.min(100, ((totalSeconds - counter) / totalSeconds) * 100)
  );

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-white p-4">
      <div className="flex flex-col items-center justify-center border h-[500px] w-[90%] px-5 rounded-md">
        <h1 className="text-2xl md:text-3xl font-semibold text-center mb-2 text-black">
          Waiting for verification on your phone
        </h1>
        <p className="text-gray-600 text-center max-w-md mb-10">
          We&apos;ve sent a verification link to your email/mobile. Please open
          your mobile app and complete the verification process
        </p>

        {/* Progress Bar */}
        <div className="w-full max-w-3xl h-2 bg-gray-200 rounded-full mb-6">
          <div
            className="h-full bg-[#3F51B5] rounded-full transition-all"
            style={{ width: `${progressPercent}%` }}
          ></div>
        </div>

        <p className="text-gray-500 mb-6">
          Started at:{" "}
          {startTime.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>

        <button className="px-5 py-2 bg-[#3F51B5] text-white rounded-full shadow hover:bg-blue-600 transition">
          Auto Refreshing in {formatTime(counter)}
        </button>
      </div>
    </div>
  );
}
