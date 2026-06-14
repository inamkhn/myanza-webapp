"use client";
import { KYC_VERIFICATION_QUERY } from "@/lib/graphql/apis";
import { useQuery } from "@apollo/client/react";
import React, { ReactElement, ReactNode } from "react";
import QRCode from "react-qr-code";

interface KYCVerificationResponse {
  kYCToken: string; // ✅ match GraphQL response
}

interface KYCChildProps {
  kyctoken: string;
}

export default function UserVerificationLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { data, error } = useQuery<KYCVerificationResponse>(
    KYC_VERIFICATION_QUERY
  );

  const kyctoken = data?.kYCToken ?? ""; // ✅ fixed
  if(kyctoken){
    localStorage.setItem('KYCToken', kyctoken)
  }

  // Safely clone element if it's a ReactElement, otherwise render as-is
  const childrenWithProps = React.isValidElement(children)
    ? React.cloneElement(children as ReactElement<KYCChildProps>, { kyctoken })
    : children;

  return (
    <div className="flex items-center justify-center min-h-screen bg-white px-[4%]">
      <div
        className="w-full max-w-[1536px] flex flex-col lg:flex-row items-center justify-between border-2 border-neutral-200
         rounded-2xl lg:rounded-[56px] lg:max-h-[881px] p-2 md:p-6 xl:px-[131px] lg:py-[30px] 2xl:py-[74px] gap-8 bg-white"
      >
        <div className="w-full flex justify-center lg:justify-start">
          <div className="flex flex-col items-center">
            <h2 className="text-2xl font-semibold mb-10 text-black">
              Verification Session
            </h2>
            <QRCode
              size={256}
              style={{ height: "auto", maxWidth: "100%", width: "100%" }}
              value={`https://af5320f60115.ngrok-free.app/verify/${kyctoken}/upload`}
              viewBox="0 0 256 256"
            />
          </div>
        </div>

        <div className="flex w-full max-w-[617px] flex-col h-full px-2 py-6 md:p-6 xl:px-10 2xl:py-12 border border-neutral-200 rounded-[40px] text-black gap-6">
          {childrenWithProps}
        </div>
      </div>
    </div>
  );
}
