"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AiOutlineUser } from "react-icons/ai";
import { CiCamera } from "react-icons/ci";
import { IoCheckmark } from "react-icons/io5";

export default function VerificationSession() {
  const router = useRouter();
  const params = useParams();
  const kyctoken = params?.session as string;
  const [verificationUrl, setVerificationUrl] = useState("");
  const [sessionId, setSessionId] = useState("123");

  // useEffect(() => {
  //   fetch("/api/verification/start")
  //     .then((res) => res.json())
  //     .then((data) => {
  //       setVerificationUrl(data.verificationUrl);
  //       setSessionId(data.sessionId);
  //     });
  // }, []);

  // // Optional polling to check verification status
  // useEffect(() => {
  //   if (!sessionId) return;
  //   const interval = setInterval(async () => {
  //     const res = await fetch(
  //       `/api/verification/status?sessionId=${sessionId}`
  //     );
  //     const data = await res.json();
  //     if (data.status === "verified") {
  //       clearInterval(interval);
  //       alert("Verification completed!");
  //     }
  //   }, 5000);
  //   return () => clearInterval(interval);
  // }, [sessionId]);

  const token =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI2YjgwZGUxZi1jYThiLTQzMmYtOTc2Yi04YjU1MWQzYWMyNTciLCJwdXJwb3NlIjoia3ljIiwiaWF0IjoxNzYyMTU0NjQ3LCJleHAiOjE3NjIxNTUyNDd9.jSpilmoLlX-7BSU4ZG6K9R3JRxousYiGfzOTgKsF6sg";

  return (
    <div className="flex justify-center items-center">
      <div className="flex gap-10 py-10 rounded-2xl ">
        {/* Steps Section */}
        <div className=" bg-white p-6 rounded-xl">
          <h3 className="text-2xl text-[#0D171C] font-bold mb-2">
            Continue Verification on Your Phone
          </h3>
          <p className="text-[#0D171C] mb-4 text-sm">
            Scan this QR with your phone camera or open the short link.
          </p>

          <ul className="flex flex-col gap-3">
            <li className="bg-[#F7FAFC] flex items-center gap-2 rounded-lg px-4 py-2">
              <div className="bg-[#3F51B5] p-2 rounded">
                <CiCamera size={20} className="text-white" />
              </div>
              <div className="flex flex-col item-center">
                <strong>Scan</strong>
                <p className="text-sm text-gray-500">
                  Point your phone&apos;s camera at the QR code to start the
                  verification process.
                </p>
              </div>
            </li>
            <li className="bg-[#F7FAFC] flex items-center gap-2 rounded-lg px-4 py-2">
              <div className="bg-[#3F51B5] p-2 rounded">
                <AiOutlineUser size={20} className="text-white" />
              </div>
              <div className="flex flex-col item-center">
                <strong>Take Selfie</strong>
                <p className="text-sm text-gray-500">
                  Follow the on-screen instructions to take a selfie for
                  comparison.
                </p>
              </div>
            </li>
            <li className="bg-[#F7FAFC] flex items-center gap-2 rounded-lg px-4 py-2">
              <div className="bg-[#3F51B5] p-2 rounded">
                <IoCheckmark size={20} className="text-white" />
              </div>
              <div className="flex flex-col item-center">
                <strong>Done</strong>
                <p className="text-sm text-gray-500">
                  Once completed, the verification status will be updated.
                </p>
              </div>
            </li>
          </ul>

          <div className="flex gap-4 mt-6">
            <button
              onClick={() => router.back()}
              className="border border-[#3F51B5] text-[#3F51B5] px-4 py-2 rounded-full w-full cursor-pointer"
            >
              Cancel Verification
            </button>
            <button
              onClick={() => {
                // router.push(`/verify/waiting-verification`);
                router.push(`/verify/${kyctoken}/upload`);
              }}
              className="bg-[#3F51B5] text-white px-4 py-2 rounded-full w-full"
            >
              Send Link to Phone
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
