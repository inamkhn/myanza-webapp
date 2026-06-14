"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { setUser } from "@/redux/store/slices/authSlices";
import { getImageUrl } from "@/utils/Helper";
import { TextShowOnProfile } from "./TextShowOnProfile";
import { useRouter } from "next/navigation";
import {
  useApolloClient,
  useLazyQuery,
  useMutation,
} from "@apollo/client/react";
import {
  START_KYC_RECOVERY_SESSION_QUERY,
  GET_CHALLENGE_QUERY,
  PROFILE_QUERY,
  VERIFY_PHASE_SIGNATURE_MUTATION,
} from "@/lib/graphql/apis";
import {
  ProfileData,
  VerifySignatureResponse,
  VerifySignatureVars,
} from "@/utils/types";
import { createWalletFromSecretOrPhrase } from "@/components/ApiVerification/ApiVerification";

interface GenerateForceKYCTokenResponse {
  startKycRecoverySession: string;
}

interface GetChallengeResponse {
  getChellage: string;
}
export default function PhraseVerificationModal() {
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const client = useApolloClient();
  const hasFetchedUserRef = useRef(false);
  const [phrase, setPhrase] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [forgotTokenError, setForgotTokenError] = useState<string>("");
  const [verifying, setVerifying] = useState(false);
  const router = useRouter();

  // Hydrate user from API when this page is loaded outside (main) layout (so Redux was never set)
  useEffect(() => {
    if (currentUser != null) return;
    if (hasFetchedUserRef.current) return;
    hasFetchedUserRef.current = true;
    const fetchUser = async () => {
      try {
        const { data } = await client.query<ProfileData>({
          query: PROFILE_QUERY,
          fetchPolicy: "no-cache",
        });
        if (data) dispatch(setUser(data));
      } catch {
        hasFetchedUserRef.current = false;
      }
    };
    fetchUser();
  }, [currentUser, client, dispatch]);

  // Verify signature mutation (publicKey + signature + challenge)
  const [verifySignature, { loading }] = useMutation<
    VerifySignatureResponse,
    VerifySignatureVars
  >(VERIFY_PHASE_SIGNATURE_MUTATION);
  // Generate ForceKYC Token Query
  const [startKycRecoverySession, { loading: startKycRecoverySessionLoading }] =
    useLazyQuery<GenerateForceKYCTokenResponse>(
      START_KYC_RECOVERY_SESSION_QUERY,
      { fetchPolicy: "network-only" },
    );

  // Get Challenge Query
  const [getChallenge] = useLazyQuery<GetChallengeResponse>(
    GET_CHALLENGE_QUERY,
    { fetchPolicy: "network-only" },
  );

  // Handle Verify: create keypair from phrase, sign challenge, then verify identity
  const handleVerify = async () => {
    if (!phrase.trim()) {
      setError("Please enter the verification token to proceed");
      return;
    }

    setError("");
    setVerifying(true);

    try {
      // 1) Get challenge from server
      const { data: challengeData } = await getChallenge();
      const challenge = challengeData?.getChellage;
      if (!challenge) {
        setError("Could not get verification challenge. Please try again.");
        setVerifying(false);
        return;
      }

      // 2) Create wallet: if user pastes 64-char hex (enrollment secret), use it directly so fingerprint matches stored
      const wallet = await createWalletFromSecretOrPhrase(phrase.trim());

      // 3) Sign the challenge with the derived private key
      const signatureBase64 = wallet.signChallenge(challenge);
      const publicKeyPem = wallet.getPublicKeyPem();

      // 4) Verify signature on server
      const { data } = await verifySignature({
        variables: {
          publicKeyPem,
          signatureBase64,
          challenge,
        },
      });

      if (data?.verifySignature?.verified) {
        router.push("/");
      } else {
        setError(data?.verifySignature?.message || "Verification failed");
      }
    } catch (err: any) {
      console.error("Verification error:", err);
      setError(
        err?.message ||
          "An error occurred during verification. Please try again.",
      );
    } finally {
      setVerifying(false);
    }
  };

  // Handle Forgot Token — always hit network so request shows in browser
  const handleForgotToken = async () => {
    setForgotTokenError("");
    try {
      const { data } = await startKycRecoverySession();

      const token = data?.startKycRecoverySession;

      if (token) {
        router.push(`/location`);
      } else {
        setForgotTokenError(
          "Start KYC recovery session failed. Please try again.",
        );
      }
    } catch (err: any) {
      const message =
        err?.graphQLErrors?.[0]?.message ||
        err?.message ||
        "Could not start KYC recovery session. Please try again.";
      setForgotTokenError(message);
      console.error("Start KYC recovery session error:", err);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-white px-[4%]">
      <div className="w-full mx-auto py-8 border border-gray-200 rounded-2xl">
        <div className=" flex flex-col items-center">
          <div className="w-full max-w-2xl bg-white flex flex-col items-center rounded-xl p-2">
            {/* Header Icon - Large Badge */}
            <div className="flex justify-center mb-8">
              <Image
                src={"/images/verify.png"}
                alt="Verified Badge"
                width={60}
                height={60}
                unoptimized
                className="object-contain"
              />
            </div>

            {/* Username Pill */}
            <div className="flex justify-center mb-6">
              <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-full px-2 py-1 shadow-sm">
                {currentUser?.profile?.profileImage ? (
                  <img
                    src={getImageUrl(currentUser?.profile?.profileImage)}
                    alt="profile image"
                    className="w-10 h-10 rounded-full object-fit"
                  />
                ) : (
                  <TextShowOnProfile
                    firstLetter={
                      currentUser?.profile?.username
                        ? currentUser?.profile?.username
                            ?.charAt(0)
                            .toUpperCase()
                        : "A"?.charAt(0).toUpperCase()
                    }
                    width={10}
                    height={10}
                  />
                )}
                <span className="text-sm md:text-base font-medium text-black">
                  @{currentUser?.profile?.username}
                  {/* currentUser?.profile?.username */}
                </span>
              </div>
            </div>

            {/* Title */}
            <h2 className="text-center text-gray-400 font-medium text-sm md:text-lg mb-8 max-w-md">
              Paste the verification token to confirm your identity
            </h2>

            {/* Textarea Container */}
            <div className="w-full mb-6 relative">
              <textarea
                rows={2}
                value={phrase}
                onChange={(e) => {
                  setPhrase(e.target.value);
                  setError("");
                }}
                placeholder="Enter your identity verification token"
                className="w-full resize-none rounded-xl border border-gray-300 bg-white px-4 py-4 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#3F51B5] focus:border-[#3F51B5]"
              />
              {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
              {forgotTokenError && (
                <p className="text-red-500 text-sm mt-2">{forgotTokenError}</p>
              )}
              <div className="flex justify-end">
                <button
                  onClick={handleForgotToken}
                  disabled={startKycRecoverySessionLoading}
                  className=" text-sm md:text-base text-[#3F51B5] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {startKycRecoverySessionLoading
                    ? "Loading..."
                    : "forgot phrase?"}
                </button>
              </div>
            </div>

            {/* Actions - Buttons Side by Side */}
            <div className="flex items-center justify-end gap-4 w-full">
              <button
                onClick={() => router.push("/")}
                className="px-8 py-2 rounded-full border-1 cursor-pointer border-[#3F51B5] text-[#3F51B5] font-medium hover:bg-[#3F51B5]/5 transition-colors bg-white"
              >
                Skip
              </button>

              <button
                onClick={handleVerify}
                disabled={loading || verifying}
                className="px-4 py-2 rounded-full bg-[#3F51B5] text-white cursor-pointer font-medium hover:bg-[#3F51B5]/90 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading || verifying ? "Verifying..." : "Verify"}
                {!loading && !verifying && (
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M7.5 15L12.5 10L7.5 5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
