"use client";

import VerifySuccessComponent from "@/components/Verifications/VerifySuccessComponent";
import ApiVerification from "@/components/ApiVerification/ApiVerification";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useRef } from "react";
import { useApolloClient, useMutation, useQuery } from "@apollo/client/react";
import {
  PROFILE_QUERY,
  VERIFICATION_STATUS_QUERY_SUCCESS,
  VERIFY_FINGERPRINT_MUTATION,
} from "@/lib/graphql/apis";
import {
  ProfileData,
  VerificationStatusData,
  VerifyFingerprintResponse,
  VerifyFingerprintVars,
} from "@/utils/types";
import { useDispatch } from "react-redux";
import { setUser } from "@/redux/store/slices/authSlices";
import VerifySuccessSkeleton from "./VerificationSuccessSkeleton";
import { UserVerificationStatus } from "@/utils/enum";

const VerifySuccessContent = () => {
  const searchParams = useSearchParams();
  const client = useApolloClient();
  const dispatch = useDispatch();
  const [verificationSecret, setVerificationSecret] = useState<string | null>(
    null
  );
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [fingerStatus, setFingerStatus] = useState<boolean>(false);
  const hasFetchedRef = useRef(false);

  const { data: verificationStatusData, loading: verificationStatusLoading } =
    useQuery<VerificationStatusData>(VERIFICATION_STATUS_QUERY_SUCCESS, {
      fetchPolicy: "network-only", // Always fetch fresh status when user lands on this page
    });

  // ✅ Fetch user data to keep Redux hydrated on this page (ONLY ONCE)
  useEffect(() => {
    // ✅ Prevent multiple API calls - check if we've already fetched
    if (hasFetchedRef.current) {
      return;
    }

    // ✅ Mark as fetched immediately to prevent concurrent calls
    hasFetchedRef.current = true;

    const fetchUser = async () => {
      try {
        const { data } = await client.query<ProfileData>({
          query: PROFILE_QUERY,
          fetchPolicy: "no-cache",
        });
        if (data) {
          // ✅ Update Redux with fresh user data
          dispatch(setUser(data));
        }
      } catch (error) {
        console.log("Error fetching profile:", error);
        // ✅ Reset ref on error so we can retry if needed (optional)
        // hasFetchedRef.current = false;
        // ✅ Don't clear user data if fetch fails - preserve existing Redux state
        // This ensures user data remains in Redux even if the query fails
        // The existing user data from Redux Persist will be preserved
      }
    };

    // ✅ Fetch to get fresh data (especially after verification)
    // If fetch fails, existing Redux state is preserved
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Empty deps - only run once on mount

  // ✅ Verify Fingerprint Mutation
  const [verifyFingerprint, { loading: verifyFingerprintLoading }] =
    useMutation<VerifyFingerprintResponse, VerifyFingerprintVars>(
      VERIFY_FINGERPRINT_MUTATION
    );

  // ✅ Verify Fingerprint
  useEffect(() => {
    if (fingerprint) {
      const verifyFingerprintFunction = async () => {
        try {
          const { data } = await verifyFingerprint({
            variables: { pubKeyFingerPrint: fingerprint },
          });
          if (data?.verifyFingerprint?.verified) {
            console.log("Verify Fingerprint:", data);
            setFingerStatus(data?.verifyFingerprint?.status);
          } else {
            console.log(
              "Verify Fingerprint failed:",
              data?.verifyFingerprint?.message
            );
          }
        } catch (error) {
          console.log("Error verifying fingerprint:", error);
        }
      };
      verifyFingerprintFunction();
    }
  }, [fingerprint]);
  // eslint-disable-next-line react-hooks/exhaustive-deps

  // ✅ Get verification data from query params
  const verificationData = {
    phrase: searchParams.get("phrase") || "",
    profileImage: searchParams.get("profileImage") || "",
    username: searchParams.get("username") || "",
    verifiedBadge: searchParams.get("verifiedBadge") || "",
  };

  // Get userId and cnic for API verification (if available)
  const userId = searchParams.get("userId") || undefined;
  const cnic = searchParams.get("cnic") || undefined;

  return (
    <div className="flex items-center justify-center min-h-screen bg-white px-[4%]">
      {/* API Verification component - runs in background */}
      {/* {userId  && ( */}
      {verificationStatusData?.getVerificationStatus?.status ===
        UserVerificationStatus.VERIFIED &&
        !verificationStatusData?.getVerificationStatus?.secretIssued && (
          <ApiVerification
            userId={userId}
            onEnrollmentComplete={(secret, fingerprint) => {
              console.log("Enrollment complete. Secret:", secret);
              // You can save the secret to localStorage or state here
              setVerificationSecret(secret);
              setFingerprint(fingerprint);
            }}
            onVerificationComplete={(result) => {
              console.log("Verification complete:", result);
            }}
          />
        )}
      {/* )} */}

      <div
        className="w-full max-w-[1536px] flex flex-col lg:flex-row items-center justify-between border-2 border-neutral-200
       rounded-2xl lg:rounded-[56px] lg:max-h-[881px] p-2 md:p-6 xl:px-[80px] lg:py-[30px] 2xl:py-[74px] gap-2 bg-white"
      >
        {verificationStatusLoading ? (
          <VerifySuccessSkeleton />
        ) : (
          <VerifySuccessComponent
            verificationData={verificationData}
            verificationSecret={verificationSecret}
            verificationStatusData={verificationStatusData}
            fingerStatus={fingerStatus}
          />
        )}
      </div>
    </div>
  );
};

const VerifySuccess = () => {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen bg-white px-[4%]">
          <div className="w-full max-w-[1536px] flex flex-col lg:flex-row items-center justify-between border-2 border-neutral-200 rounded-2xl lg:rounded-[56px] lg:max-h-[881px] p-2 md:p-6 xl:px-[80px] lg:py-[30px] 2xl:py-[74px] gap-2 bg-white">
            <div className="flex items-center justify-center min-h-[60vh] px-1 md:px-4 w-full">
              <div className="animate-pulse text-gray-500">Loading...</div>
            </div>
          </div>
        </div>
      }
    >
      <VerifySuccessContent />
    </Suspense>
  );
};

export default VerifySuccess;
