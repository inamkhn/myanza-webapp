"use client";
import Button from "@/components/button";
import { START_VERIFICATION_TOKEN_QUERY } from "@/lib/graphql/apis";
import { StartVerificationTokenData } from "@/utils/authTypes";
import { useApolloClient } from "@apollo/client/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MdVerified } from "react-icons/md";
import { IoIosInformationCircle } from "react-icons/io";

const buttons = [
  {
    label: "Continue as Normal user",
    desc: "Basic access - limited features, no encryption",
    btn: "learn more",
  },
  {
    label: "Verify yourself",
    desc: "Verified Access, End-to-end encryption. Always secure",
    btn: "learn more",
    icon: <MdVerified className="text-[#3F51B5]" />,
  },
];
export default function UserType() {
  const [active, setActive] = useState("Verify yourself");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVerificationPending, setIsVerificationPending] = useState(false);
  const handleButtonClick = (label: string) => {
    setActive(label);
  };

  // Using useRouter from next/navigation to handle navigation
  const router = useRouter();
  const client = useApolloClient();

  const handleNext = async () => {
    if (active === "Continue as Normal user") {
      router.push("/");
    } else {
      // Fetch token first, then navigate
      setLoading(true);
      try {
        // ✅ Use client.query with fetchPolicy: "network-only" to always fetch fresh token (bypass cache)
        const { data } = await client.query<StartVerificationTokenData>({
          query: START_VERIFICATION_TOKEN_QUERY,
          fetchPolicy: "network-only", // Always fetch from network, never use cache
        });
        const token = data?.startKYCVerification;
        if (token) {
          // Navigate to location page with token in URL
          router.push(`/location`);
        } else {
          console.error("❌ No verification token received from query");
        }
      } catch (err: any) {
        console.error("❌ Error fetching token:", err);

        // Extract error message from Apollo Client error
        let errorMessage =
          "An error occurred while fetching verification token";
        let verificationPending = false;

        // Check for GraphQL errors
        if (err?.graphQLErrors && err.graphQLErrors.length > 0) {
          errorMessage = err.graphQLErrors[0].message;
        } else if (err?.message) {
          errorMessage = err.message;
        } else if (typeof err === "string") {
          errorMessage = err;
        }

        // Check if error is about verification pending
        if (
          errorMessage.includes("Your verification is pending") ||
          errorMessage.includes(
            "Please wait for the verification to be completed"
          )
        ) {
          verificationPending = true;
          setIsVerificationPending(true);
        }

        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <>
      <div className="flex flex-col gap-4 mt-6">
        <div>
          {buttons.map((button, index) => (
            <div
              onClick={() => handleButtonClick(button.label)}
              key={index}
              className={`flex flex-col items-start gap-2 mb-4 p-4 border bg-[#F6F7FF] cursor-pointer ${
                active === button.label
                  ? "border-[#3F51B5] shadow-lg"
                  : "border-gray-100"
              } rounded-2xl hover:shadow-md transition-shadow`}
            >
              <div className="flex items-center gap-2">
                {button.icon && <span className="text-2xl">{button.icon}</span>}
                <h2 className="text-lg font-semibold text-[#3F51B5]">
                  {button.label}
                </h2>
              </div>
              <p className="text-neutral-400 text-sm">{button.desc}</p>
              <button
                onClick={() => router.push("/profile-plain")}
                className="text-[#3F51B5] text-sm hover:underline cursor-pointer"
              >
                {button.btn}
              </button>
            </div>
          ))}
        </div>

        {/* Error message above buttons */}
        {error && (
          <div className="bg-yellow-100 rounded-2xl p-4 text-[#717171] text-sm flex items-start gap-1">
            <span className="mt-0.2">
              <IoIosInformationCircle size={20} color="#FFC107" />
            </span>
            <span className="text-xs md:text-base">{error}</span>
          </div>
        )}

        <div className="mt-6 flex items-center gap-4">
          <Button
            onClick={() => {
              if (isVerificationPending) {
                // Navigate to home when verification is pending
                router.push("/");
              } else {
                handleNext();
              }
            }}
            type="button"
            disabled={loading}
            className="w-full bg-[#3F51B5] text-white rounded-[40px] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Loading..." : isVerificationPending ? "Home" : "Next"}
          </Button>
        </div>
      </div>
    </>
  );
}
